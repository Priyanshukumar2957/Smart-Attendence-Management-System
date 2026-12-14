const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { authenticateToken, requireRole } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

router.use(authenticateToken, requireRole('ADMIN'));

function mapStudentRow(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    department: row.department,
    semester: row.semester,
    gender: row.gender,
    profileImage: row.profile_image || '',
    createdAt: row.created_at
  };
}

router.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const department = String(req.query.department || '').trim();
    const semester = String(req.query.semester || '').trim();

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(LOWER(full_name) LIKE ? OR LOWER(student_id) LIKE ? OR LOWER(email) LIKE ?)');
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
      `SELECT id, student_id, full_name, email, phone, department, semester, gender, profile_image, created_at
       FROM students ${where} ORDER BY student_id ASC`,
      params
    );

    return res.json(rows.map(mapStudentRow));
  } catch (err) {
    return next(err);
  }
});

router.post('/', upload.single('profileImageFile'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const studentId = String(req.body.studentId || '').trim().toUpperCase();
    const fullName = String(req.body.fullName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const department = String(req.body.department || '').trim();
    const semester = String(req.body.semester || '').trim();
    const gender = String(req.body.gender || '').trim();
    const password = String(req.body.password || '') || 'student123';
    const profileImage = req.file ? `/uploads/${req.file.filename}` : '';

    if (!studentId || !fullName || !email || !phone || !department || !semester || !gender) {
      return res.status(400).json({ error: 'Please fill in all required student fields.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      return res.status(400).json({ error: 'Please enter a valid phone number (7-15 digits).' });
    }

    const [dupId] = await conn.query('SELECT id FROM students WHERE LOWER(student_id) = ?', [studentId.toLowerCase()]);
    if (dupId.length > 0) {
      return res.status(409).json({ error: `Student ID "${studentId}" already exists.` });
    }

    const [dupEmail] = await conn.query('SELECT id FROM users WHERE LOWER(email) = ?', [email]);
    if (dupEmail.length > 0) {
      return res.status(409).json({ error: `Email "${email}" is already registered.` });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO students (student_id, full_name, email, phone, department, semester, gender, profile_image)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [studentId, fullName, email, phone, department, semester, gender, profileImage]
    );

    await conn.query(
      `INSERT INTO users (role, name, email, password_hash, student_id, department, phone)
       VALUES ('STUDENT', ?, ?, ?, ?, ?, ?)`,
      [fullName, email, passwordHash, studentId, department, phone]
    );
    await conn.commit();

    const [created] = await conn.query('SELECT * FROM students WHERE id = ?', [result.insertId]);
    return res.status(201).json(mapStudentRow(created[0]));
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
});

router.put('/:id', upload.single('profileImageFile'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    const [existingRows] = await conn.query('SELECT * FROM students WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }
    const existing = existingRows[0];

    const studentId = String(req.body.studentId || '').trim().toUpperCase();
    const fullName = String(req.body.fullName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const department = String(req.body.department || '').trim();
    const semester = String(req.body.semester || '').trim();
    const gender = String(req.body.gender || '').trim();
    const password = String(req.body.password || '');
    const removeImage = req.body.removeImage === 'true' || req.body.removeImage === true;

    let profileImage = existing.profile_image || '';
    if (req.file) {
      profileImage = `/uploads/${req.file.filename}`;
    } else if (removeImage) {
      profileImage = '';
    }

    if (!studentId || !fullName || !email || !phone || !department || !semester || !gender) {
      return res.status(400).json({ error: 'Please fill in all required student fields.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      return res.status(400).json({ error: 'Please enter a valid phone number (7-15 digits).' });
    }

    const [dupId] = await conn.query(
      'SELECT id FROM students WHERE LOWER(student_id) = ? AND id <> ?',
      [studentId.toLowerCase(), id]
    );
    if (dupId.length > 0) {
      return res.status(409).json({ error: `Student ID "${studentId}" already exists.` });
    }

    const [dupEmail] = await conn.query(
      'SELECT id FROM users WHERE LOWER(email) = ? AND (student_id IS NULL OR student_id <> ?)',
      [email, existing.student_id]
    );
    if (dupEmail.length > 0) {
      return res.status(409).json({ error: `Email "${email}" is already registered to another user.` });
    }

    await conn.beginTransaction();
    await conn.query(
      `UPDATE students
       SET student_id = ?, full_name = ?, email = ?, phone = ?, department = ?, semester = ?, gender = ?, profile_image = ?
       WHERE id = ?`,
      [studentId, fullName, email, phone, department, semester, gender, profileImage, id]
    );

    if (password) {
      const hash = await bcrypt.hash(password, 10);
      await conn.query(
        'UPDATE users SET name = ?, email = ?, department = ?, phone = ?, password_hash = ? WHERE student_id = ?',
        [fullName, email, department, phone, hash, studentId]
      );
    } else {
      await conn.query(
        'UPDATE users SET name = ?, email = ?, department = ?, phone = ? WHERE student_id = ?',
        [fullName, email, department, phone, studentId]
      );
    }
    await conn.commit();

    const [updated] = await conn.query('SELECT * FROM students WHERE id = ?', [id]);
    return res.json(mapStudentRow(updated[0]));
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [result] = await pool.query('DELETE FROM students WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
