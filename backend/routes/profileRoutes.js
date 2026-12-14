const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { authenticateToken } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

router.use(authenticateToken);

router.get('/', async (req, res, next) => {
  try {
    if (req.user.role === 'ADMIN') {
      const [rows] = await pool.query(
        'SELECT id, role, name, email, department, phone FROM users WHERE id = ? LIMIT 1',
        [req.user.id]
      );
      if (!rows[0]) return res.status(404).json({ error: 'Profile not found.' });
      return res.json(rows[0]);
    }

    const [rows] = await pool.query(
      `SELECT s.student_id AS studentId, s.full_name AS name, s.email, s.phone,
              s.department, s.semester, s.profile_image AS profileImage
       FROM students s WHERE s.student_id = ? LIMIT 1`,
      [req.user.studentId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Student profile not found.' });
    return res.json({ role: 'STUDENT', ...rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.put('/', upload.single('profileImageFile'), async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const [dupUser] = await conn.query(
      'SELECT id FROM users WHERE LOWER(email) = ? AND id <> ?',
      [email, req.user.id]
    );
    if (dupUser.length > 0) {
      return res.status(409).json({ error: 'This email address is already used by another account.' });
    }

    if (req.user.role === 'ADMIN') {
      await conn.query('UPDATE users SET name = ?, email = ? WHERE id = ?', [name, email, req.user.id]);
      return res.json({
        user: {
          id: req.user.id,
          role: 'ADMIN',
          name,
          email,
          studentId: null,
          department: req.user.department || '',
          semester: ''
        }
      });
    }

    // Student: ONLY permitted to update name, email, phone, and profileImage
    const phone = String(req.body.phone || '').trim();
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      return res.status(400).json({ error: 'Please enter a valid phone number (7-15 digits).' });
    }

    const [stuRows] = await conn.query(
      'SELECT student_id, department, semester, profile_image FROM students WHERE student_id = ? LIMIT 1',
      [req.user.studentId]
    );
    if (!stuRows[0]) {
      return res.status(404).json({ error: 'Student profile not found.' });
    }

    const removeImage = req.body.removeImage === 'true' || req.body.removeImage === true;
    let profileImage = stuRows[0].profile_image || '';
    if (req.file) {
      profileImage = `/uploads/${req.file.filename}`;
    } else if (removeImage) {
      profileImage = '';
    }

    await conn.beginTransaction();
    await conn.query(
      'UPDATE students SET full_name = ?, email = ?, phone = ?, profile_image = ? WHERE student_id = ?',
      [name, email, phone, profileImage, req.user.studentId]
    );
    await conn.query(
      'UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ?',
      [name, email, phone, req.user.id]
    );
    await conn.commit();

    return res.json({
      user: {
        id: req.user.id,
        role: 'STUDENT',
        name,
        email,
        phone,
        studentId: stuRows[0].student_id,
        department: stuRows[0].department,
        semester: stuRows[0].semester,
        profileImage
      }
    });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
});

router.put('/password', async (req, res, next) => {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'User not found.' });

    const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [nextHash, req.user.id]);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
