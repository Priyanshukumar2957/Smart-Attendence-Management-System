const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');
const { authenticateToken, requireRole } = require('../middleware/authMiddleware');

function getLocalISODate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function csvCell(value) {
  const s = String(value === null || value === undefined ? '' : value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

router.get('/public-stats', async (_req, res, next) => {
  try {
    const [[{ totalStudents }]] = await pool.query('SELECT COUNT(*) AS totalStudents FROM students');
    const [[{ totalSubjects }]] = await pool.query('SELECT COUNT(*) AS totalSubjects FROM subjects');
    const [[att]] = await pool.query(
      "SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS presentCount FROM attendance"
    );
    const total = Number(att.total || 0);
    const present = Number(att.presentCount || 0);
    const overallPct = total > 0 ? Math.round((present / total) * 100) : 0;

    return res.json({ totalStudents, totalSubjects, overallPct });
  } catch (err) {
    return next(err);
  }
});

router.get('/admin-dashboard', authenticateToken, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const today = getLocalISODate();
    const chartMode = req.query.chartMode === 'months' ? 'months' : 'currentMonth';

    const [[{ totalStudents }]] = await pool.query('SELECT COUNT(*) AS totalStudents FROM students');
    const [[{ totalSubjects }]] = await pool.query('SELECT COUNT(*) AS totalSubjects FROM subjects');
    const [[todayStats]] = await pool.query(
      `SELECT
         COUNT(*) AS totalToday,
         SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS presentToday,
         SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) AS absentToday
       FROM attendance WHERE attendance_date = ?`,
      [today]
    );
    const [[overallStats]] = await pool.query(
      "SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS presentCount FROM attendance"
    );

    const overallTotal = Number(overallStats.total || 0);
    const overallPresent = Number(overallStats.presentCount || 0);
    const overallPct = overallTotal > 0 ? Math.round((overallPresent / overallTotal) * 100) : 0;

    let chartSeries = [];
    if (chartMode === 'months') {
      const [rows] = await pool.query(
        `SELECT DATE_FORMAT(attendance_date, '%Y-%m') AS ym,
                COUNT(*) AS total,
                SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS presentCount
         FROM attendance
         GROUP BY ym
         ORDER BY ym DESC
         LIMIT 6`
      );
      chartSeries = rows.reverse().map((r) => {
        const [y, m] = r.ym.split('-');
        const label = new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-US', {
          month: 'short',
          year: '2-digit'
        });
        const total = Number(r.total);
        const present = Number(r.presentCount);
        return {
          label,
          value: total > 0 ? Math.round((present / total) * 100) : 0,
          meta: `${present}/${total} present`
        };
      });
    } else {
      const monthPrefix = today.slice(0, 7);
      const [rows] = await pool.query(
        `SELECT DATE_FORMAT(attendance_date, '%Y-%m-%d') AS d,
                COUNT(*) AS total,
                SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS presentCount
         FROM attendance
         WHERE DATE_FORMAT(attendance_date, '%Y-%m') = ?
         GROUP BY d
         ORDER BY d DESC
         LIMIT 10`,
        [monthPrefix]
      );
      chartSeries = rows.reverse().map((r) => {
        const parts = r.d.split('-');
        const total = Number(r.total);
        const present = Number(r.presentCount);
        return {
          label: `${parts[2]}/${parts[1]}`,
          value: total > 0 ? Math.round((present / total) * 100) : 0,
          meta: `${present}/${total} present`
        };
      });
    }

    const [recentSessions] = await pool.query(
      `SELECT DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS date,
              a.subject_id AS subjectId,
              sub.subject_code AS subjectCode,
              sub.subject_name AS subjectName,
              SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS presentCount,
              SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absentCount
       FROM attendance a
       INNER JOIN subjects sub ON sub.subject_id = a.subject_id
       GROUP BY a.attendance_date, a.subject_id, sub.subject_code, sub.subject_name
       ORDER BY a.attendance_date DESC
       LIMIT 6`
    );

    return res.json({
      stats: {
        totalStudents: Number(totalStudents),
        totalSubjects: Number(totalSubjects),
        presentToday: Number(todayStats.presentToday || 0),
        absentToday: Number(todayStats.absentToday || 0),
        totalToday: Number(todayStats.totalToday || 0),
        overallPct
      },
      chartSeries,
      recentSessions: recentSessions.map((s) => ({
        date: s.date,
        subjectId: s.subjectId,
        subjectCode: s.subjectCode,
        subjectName: s.subjectName,
        present: Number(s.presentCount || 0),
        absent: Number(s.absentCount || 0)
      }))
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/summary', authenticateToken, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const today = getLocalISODate();
    const selectedDate = String(req.query.date || today).trim();
    const selectedMonth = String(req.query.month || today.slice(0, 7)).trim();
    const department = String(req.query.department || '').trim();
    const semester = String(req.query.semester || '').trim();

    const stuConditions = [];
    const stuParams = [];
    if (department) {
      stuConditions.push('s.department = ?');
      stuParams.push(department);
    }
    if (semester) {
      stuConditions.push('s.semester = ?');
      stuParams.push(semester);
    }
    const stuWhere = stuConditions.length ? `WHERE ${stuConditions.join(' AND ')}` : '';

    // Daily summary scoped by student filters
    const [[dailyRow]] = await pool.query(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS presentCount,
              SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absentCount
       FROM attendance a
       INNER JOIN students s ON s.student_id = a.student_id
       ${stuWhere ? `${stuWhere} AND` : 'WHERE'} a.attendance_date = ?`,
      [...stuParams, selectedDate]
    );

    // Monthly summary
    const [[monthlyRow]] = await pool.query(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS presentCount,
              SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absentCount
       FROM attendance a
       INNER JOIN students s ON s.student_id = a.student_id
       ${stuWhere ? `${stuWhere} AND` : 'WHERE'} DATE_FORMAT(a.attendance_date, '%Y-%m') = ?`,
      [...stuParams, selectedMonth]
    );

    // Student-wise breakdown
    const [studentRows] = await pool.query(
      `SELECT s.student_id AS studentId, s.full_name AS fullName, s.department, s.semester,
              COUNT(a.id) AS total,
              SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS presentCount,
              SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absentCount
       FROM students s
       LEFT JOIN attendance a ON a.student_id = s.student_id
       ${stuWhere}
       GROUP BY s.id, s.student_id, s.full_name, s.department, s.semester
       ORDER BY s.student_id ASC`,
      stuParams
    );

    // Subject-wise breakdown
    const subConditions = [];
    const subParams = [];
    if (department) {
      subConditions.push('sub.department = ?');
      subParams.push(department);
    }
    if (semester) {
      subConditions.push('sub.semester = ?');
      subParams.push(semester);
    }
    const subWhere = subConditions.length ? `WHERE ${subConditions.join(' AND ')}` : '';

    const [subjectRows] = await pool.query(
      `SELECT sub.subject_id AS subjectId, sub.subject_code AS subjectCode, sub.subject_name AS subjectName,
              sub.department, sub.semester,
              COUNT(a.id) AS total,
              SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS presentCount,
              SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absentCount
       FROM subjects sub
       LEFT JOIN attendance a ON a.subject_id = sub.subject_id
       ${subWhere}
       GROUP BY sub.id, sub.subject_id, sub.subject_code, sub.subject_name, sub.department, sub.semester
       ORDER BY sub.subject_code ASC`,
      subParams
    );

    const fmtSummary = (r) => {
      const total = Number(r.total || 0);
      const present = Number(r.presentCount || 0);
      const absent = Number(r.absentCount || 0);
      return {
        total,
        present,
        absent,
        pct: total > 0 ? Math.round((present / total) * 100) : 0
      };
    };

    return res.json({
      daily: fmtSummary(dailyRow),
      monthly: fmtSummary(monthlyRow),
      students: studentRows.map((r) => {
        const total = Number(r.total || 0);
        const present = Number(r.presentCount || 0);
        const absent = Number(r.absentCount || 0);
        return {
          studentId: r.studentId,
          fullName: r.fullName,
          department: r.department,
          semester: r.semester,
          total,
          present,
          absent,
          pct: total > 0 ? Math.round((present / total) * 100) : 0
        };
      }),
      subjects: subjectRows.map((r) => {
        const total = Number(r.total || 0);
        const present = Number(r.presentCount || 0);
        const absent = Number(r.absentCount || 0);
        return {
          subjectId: r.subjectId,
          subjectCode: r.subjectCode,
          subjectName: r.subjectName,
          department: r.department,
          semester: r.semester,
          total,
          present,
          absent,
          pct: total > 0 ? Math.round((present / total) * 100) : 0
        };
      })
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/export/csv', authenticateToken, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const department = String(req.query.department || '').trim();
    const semester = String(req.query.semester || '').trim();

    const conditions = [];
    const params = [];
    if (department) {
      conditions.push('s.department = ?');
      params.push(department);
    }
    if (semester) {
      conditions.push('s.semester = ?');
      params.push(semester);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT s.student_id, s.full_name, s.department, s.semester,
              COUNT(a.id) AS total,
              SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS present_count,
              SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absent_count
       FROM students s
       LEFT JOIN attendance a ON a.student_id = s.student_id
       ${where}
       GROUP BY s.id, s.student_id, s.full_name, s.department, s.semester
       ORDER BY s.student_id ASC`,
      params
    );

    const header = ['Student ID', 'Full Name', 'Department', 'Semester', 'Total Classes', 'Present', 'Absent', 'Attendance %', 'Standing'];
    const lines = [header.map(csvCell).join(',')];

    rows.forEach((r) => {
      const total = Number(r.total || 0);
      const present = Number(r.present_count || 0);
      const absent = Number(r.absent_count || 0);
      const pct = total > 0 ? Math.round((present / total) * 100) : 0;
      const standing = total === 0 ? 'N/A' : pct < 75 ? 'Low (<75%)' : 'Good';
      lines.push(
        [r.student_id, r.full_name, r.department, r.semester, total, present, absent, `${pct}%`, standing]
          .map(csvCell)
          .join(',')
      );
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendance-report.csv"');
    return res.send(lines.join('\r\n'));
  } catch (err) {
    return next(err);
  }
});

router.get('/student-dashboard', authenticateToken, requireRole('STUDENT'), async (req, res, next) => {
  try {
    const studentId = req.user.studentId;
    const [stuRows] = await pool.query(
      'SELECT student_id AS studentId, full_name AS fullName, email, phone, department, semester, profile_image AS profileImage FROM students WHERE student_id = ? LIMIT 1',
      [studentId]
    );
    if (stuRows.length === 0) {
      return res.status(404).json({ error: 'Student profile not found.' });
    }
    const student = stuRows[0];

    const [records] = await pool.query(
      `SELECT a.id, a.subject_id AS subjectId,
              DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS date,
              a.status,
              sub.subject_code AS subjectCode, sub.subject_name AS subjectName
       FROM attendance a
       INNER JOIN subjects sub ON sub.subject_id = a.subject_id
       WHERE a.student_id = ?
       ORDER BY a.attendance_date DESC, a.id DESC`,
      [studentId]
    );

    const [subjects] = await pool.query(
      `SELECT DISTINCT sub.subject_id AS subjectId, sub.subject_code AS subjectCode, sub.subject_name AS subjectName
       FROM subjects sub
       LEFT JOIN attendance a ON a.subject_id = sub.subject_id AND a.student_id = ?
       WHERE (sub.department = ? AND sub.semester = ?) OR a.id IS NOT NULL
       ORDER BY sub.subject_code ASC`,
      [studentId, student.department, student.semester]
    );

    const total = records.length;
    const present = records.filter((r) => r.status === 'Present').length;
    const absent = total - present;
    const pct = total > 0 ? Math.round((present / total) * 100) : 0;

    const subjectBreakdown = subjects.map((sub) => {
      const recs = records.filter((r) => r.subjectId === sub.subjectId);
      const sTotal = recs.length;
      const sPresent = recs.filter((r) => r.status === 'Present').length;
      const sAbsent = sTotal - sPresent;
      const sPct = sTotal > 0 ? Math.round((sPresent / sTotal) * 100) : 0;
      return {
        ...sub,
        total: sTotal,
        present: sPresent,
        absent: sAbsent,
        pct: sPct
      };
    });

    return res.json({
      student,
      stats: { total, present, absent, pct },
      subjectBreakdown,
      records
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
