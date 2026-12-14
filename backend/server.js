const path = require('node:path');
const express = require('express');

const ROOT_DIR = path.resolve(__dirname, '..');
const FRONTEND_DIR = path.join(ROOT_DIR, 'frontend');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');

require('dotenv').config({ path: path.join(ROOT_DIR, '.env') });

const { initDatabase } = require('./db/initDb');
const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const subjectRoutes = require('./routes/subjectRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const reportRoutes = require('./routes/reportRoutes');
const profileRoutes = require('./routes/profileRoutes');

const app = express();
const PORT = Number(process.env.PORT || 5500);

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Static frontend & uploaded student images
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/css', express.static(path.join(FRONTEND_DIR, 'css')));
app.use('/js', express.static(path.join(FRONTEND_DIR, 'js')));
app.use('/assets', express.static(path.join(FRONTEND_DIR, 'assets')));
app.use('/pages', express.static(path.join(FRONTEND_DIR, 'pages')));

app.get('/', (_req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

app.get('/index.html', (_req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, status: 'Smart Attendance Management System API running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/profile', profileRoutes);

// Global error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Profile image must be 2MB or smaller.' });
  }
  return res.status(err.status || 500).json({
    error: err.message || 'Internal server error.'
  });
});

async function startServer() {
  try {
    await initDatabase();
    app.listen(PORT, '127.0.0.1', () => {
      console.log(`Smart Attendance Management System server running at http://localhost:${PORT}/`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
