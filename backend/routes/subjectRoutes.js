const express = require('express');
const router = express.Router();
const { pool } = require('../config/db');
const { authenticateToken, requireRole } = require('../middleware/authMiddleware');

function mapSubjectRow(row) {
  return {
    id: row.id,
    subjectId: row.subject_id,
    subjectCode: row.subject_code,
    subjectName: row.subject_name,
    department: row.department,
    semester: row.semester
  };
}

router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const department = String(req.query.department || '').trim();
    const semester = String(req.query.semester || '').trim();

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(LOWER(subject_name) LIKE ? OR LOWER(subject_code) LIKE ? OR LOWER(subject_id) LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (department) {
      conditions.push('department = ?');
      params.push(department);
    }
    if (semester) {
      conditions.push('semester = ?');
      params.push(semester);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT id, subject_id, subject_code, subject_name, department, semester
       FROM subjects ${where} ORDER BY subject_code ASC`,
      params
    );

    return res.json(rows.map(mapSubjectRow));
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticateToken, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const subjectId = String(req.body.subjectId || '').trim().toUpperCase();
    const subjectCode = String(req.body.subjectCode || '').trim().toUpperCase();
    const subjectName = String(req.body.subjectName || '').trim();
    const department = String(req.body.department || '').trim();
    const semester = String(req.body.semester || '').trim();

    if (!subjectId || !subjectCode || !subjectName || !department || !semester) {
      return res.status(400).json({ error: 'All subject fields are required.' });
    }

    const [dupId] = await pool.query('SELECT id FROM subjects WHERE LOWER(subject_id) = ?', [subjectId.toLowerCase()]);
    if (dupId.length > 0) {
      return res.status(409).json({ error: `Subject ID "${subjectId}" already exists.` });
    }

    const [dupCode] = await pool.query('SELECT id FROM subjects WHERE LOWER(subject_code) = ?', [subjectCode.toLowerCase()]);
    if (dupCode.length > 0) {
      return res.status(409).json({ error: `Subject Code "${subjectCode}" already exists.` });
    }

    const [result] = await pool.query(
      'INSERT INTO subjects (subject_id, subject_code, subject_name, department, semester) VALUES (?, ?, ?, ?, ?)',
      [subjectId, subjectCode, subjectName, department, semester]
    );

    const [created] = await pool.query('SELECT * FROM subjects WHERE id = ?', [result.insertId]);
    return res.status(201).json(mapSubjectRow(created[0]));
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', authenticateToken, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const subjectId = String(req.body.subjectId || '').trim().toUpperCase();
    const subjectCode = String(req.body.subjectCode || '').trim().toUpperCase();
    const subjectName = String(req.body.subjectName || '').trim();
    const department = String(req.body.department || '').trim();
    const semester = String(req.body.semester || '').trim();

    if (!subjectId || !subjectCode || !subjectName || !department || !semester) {
      return res.status(400).json({ error: 'All subject fields are required.' });
    }

    const [dupId] = await pool.query(
      'SELECT id FROM subjects WHERE LOWER(subject_id) = ? AND id <> ?',
      [subjectId.toLowerCase(), id]
    );
    if (dupId.length > 0) {
      return res.status(409).json({ error: `Subject ID "${subjectId}" already exists.` });
    }

    const [dupCode] = await pool.query(
      'SELECT id FROM subjects WHERE LOWER(subject_code) = ? AND id <> ?',
      [subjectCode.toLowerCase(), id]
    );
    if (dupCode.length > 0) {
      return res.status(409).json({ error: `Subject Code "${subjectCode}" already exists.` });
    }

    const [result] = await pool.query(
      'UPDATE subjects SET subject_id = ?, subject_code = ?, subject_name = ?, department = ?, semester = ? WHERE id = ?',
      [subjectId, subjectCode, subjectName, department, semester, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Subject not found.' });
    }

    const [updated] = await pool.query('SELECT * FROM subjects WHERE id = ?', [id]);
    return res.json(mapSubjectRow(updated[0]));
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', authenticateToken, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [result] = await pool.query('DELETE FROM subjects WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Subject not found.' });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
