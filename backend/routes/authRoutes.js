const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { JWT_SECRET, authenticateToken } = require('../middleware/authMiddleware');

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1d';

function signUserToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

router.post('/admin/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const [rows] = await pool.query(
      'SELECT id, role, name, email, password_hash, department, phone FROM users WHERE role = ? AND LOWER(email) = ? LIMIT 1',
      ['ADMIN', email]
    );

    const admin = rows[0];
    if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
      return res.status(401).json({ error: 'Invalid admin email or password.' });
    }

    const user = {
      id: admin.id,
      role: 'ADMIN',
      name: admin.name,
      email: admin.email,
      studentId: null,
      department: admin.department,
      semester: ''
    };

    const token = signUserToken(user);
    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

router.post('/student/login', async (req, res, next) => {
  try {
    const identifier = String(req.body.identifier || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Student ID/Email and password are required.' });
    }

    const [rows] = await pool.query(
      `SELECT u.id, u.role, u.name, u.email, u.password_hash, u.student_id,
              s.full_name, s.department, s.semester, s.profile_image
       FROM users u
       INNER JOIN students s ON s.student_id = u.student_id
       WHERE u.role = 'STUDENT' AND (LOWER(u.email) = ? OR LOWER(u.student_id) = ?)
       LIMIT 1`,
      [identifier, identifier]
    );

    const studentUser = rows[0];
    if (!studentUser || !(await bcrypt.compare(password, studentUser.password_hash))) {
      return res.status(401).json({ error: 'Invalid Student ID/Email or password.' });
    }

    const user = {
      id: studentUser.id,
      role: 'STUDENT',
      name: studentUser.full_name,
      email: studentUser.email,
      studentId: studentUser.student_id,
      department: studentUser.department,
      semester: studentUser.semester,
      profileImage: studentUser.profile_image || ''
    };

    const token = signUserToken(user);
    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    if (req.user.role === 'ADMIN') {
      const [rows] = await pool.query(
        'SELECT id, role, name, email, department, phone FROM users WHERE id = ? LIMIT 1',
        [req.user.id]
      );
      if (!rows[0]) return res.status(404).json({ error: 'User not found.' });
      return res.json({
        user: {
          id: rows[0].id,
          role: 'ADMIN',
          name: rows[0].name,
          email: rows[0].email,
          studentId: null,
          department: rows[0].department,
          semester: ''
        }
      });
    }

    const [rows] = await pool.query(
      `SELECT u.id, u.role, s.student_id, s.full_name, s.email, s.department, s.semester, s.profile_image
       FROM users u
       INNER JOIN students s ON s.student_id = u.student_id
       WHERE u.id = ? LIMIT 1`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Student account not found.' });

    return res.json({
      user: {
        id: rows[0].id,
        role: 'STUDENT',
        name: rows[0].full_name,
        email: rows[0].email,
        studentId: rows[0].student_id,
        department: rows[0].department,
        semester: rows[0].semester,
        profileImage: rows[0].profile_image || ''
      }
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
