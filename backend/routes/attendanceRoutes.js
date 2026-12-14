const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');
const { authenticateToken, requireRole } = require('../middleware/authMiddleware');

router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const date = String(req.query.date || '').trim();
    const month = String(req.query.month || '').trim();
    const subjectId = String(req.query.subjectId || '').trim();
    const department = String(req.query.department || '').trim();
    const semester = String(req.query.semester || '').trim();

    const conditions = [];
    const params = [];

    if (req.user.role === 'STUDENT') {
      conditions.push('a.student_id = ?');
      params.push(req.user.studentId);
    }

    if (search) {
      conditions.push(
        '(LOWER(s.full_name) LIKE ? OR LOWER(a.student_id) LIKE ? OR LOWER(sub.subject_name) LIKE ? OR LOWER(sub.subject_code) LIKE ? OR LOWER(a.status) LIKE ?)'
      );
      const like = `%${search}%`;
      params.push(like, like, like, like, like);
    }
    if (date) {
      conditions.push('a.attendance_date = ?');
      params.push(date);
    }
    if (month) {
      conditions.push("DATE_FORMAT(a.attendance_date, '%Y-%m') = ?");
      params.push(month);
    }
    if (subjectId) {
      conditions.push('a.subject_id = ?');
      params.push(subjectId);
    }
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
      `SELECT a.id, a.student_id AS studentId, a.subject_id AS subjectId,
              DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS date,
              a.status, a.marked_by AS markedBy, a.updated_at AS updatedAt,
              s.full_name AS studentName, s.department, s.semester,
              sub.subject_code AS subjectCode, sub.subject_name AS subjectName
       FROM attendance a
       INNER JOIN students s ON s.student_id = a.student_id
       INNER JOIN subjects sub ON sub.subject_id = a.subject_id
       ${where}
       ORDER BY a.attendance_date DESC, a.id DESC`,
      params
    );

    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/bulk', authenticateToken, requireRole('ADMIN'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const subjectId = String(req.body.subjectId || '').trim();
    const date = String(req.body.date || '').trim();
    const records = Array.isArray(req.body.records) ? req.body.records : [];

    if (!subjectId || !date) {
      return res.status(400).json({ error: 'Subject and attendance date are required.' });
    }
    if (records.length === 0) {
      return res.status(400).json({ error: 'At least one student attendance record is required.' });
    }

    for (const rec of records) {
      if (!rec.studentId || (rec.status !== 'Present' && rec.status !== 'Absent')) {
        return res.status(400).json({ error: 'Each record must have a studentId and status (Present or Absent).' });
      }
    }

    await conn.beginTransaction();
    let createdCount = 0;
    let updatedCount = 0;

    for (const rec of records) {
      const [existing] = await conn.query(
        'SELECT id FROM attendance WHERE student_id = ? AND subject_id = ? AND attendance_date = ?',
        [rec.studentId, subjectId, date]
      );

      if (existing.length > 0) {
        await conn.query(
          'UPDATE attendance SET status = ?, marked_by = ? WHERE id = ?',
          [rec.status, req.user.name, existing[0].id]
        );
        updatedCount += 1;
      } else {
        await conn.query(
          'INSERT INTO attendance (student_id, subject_id, attendance_date, status, marked_by) VALUES (?, ?, ?, ?, ?)',
          [rec.studentId, subjectId, date, rec.status, req.user.name]
        );
        createdCount += 1;
      }
    }

    await conn.commit();
    return res.json({
      ok: true,
      createdCount,
      updatedCount,
      total: createdCount + updatedCount
    });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
});

router.patch('/:id', authenticateToken, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const status = req.body.status;
    if (status !== 'Present' && status !== 'Absent') {
      return res.status(400).json({ error: 'Status must be Present or Absent.' });
    }

    const [result] = await pool.query(
      'UPDATE attendance SET status = ?, marked_by = ? WHERE id = ?',
      [status, req.user.name, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Attendance record not found.' });
    }

    return res.json({ ok: true, id, status });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', authenticateToken, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [result] = await pool.query('DELETE FROM attendance WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Attendance record not found.' });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
