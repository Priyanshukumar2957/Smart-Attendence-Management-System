const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'smart_attendance';

function getLocalISODate(dateObj) {
  const d = dateObj || new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftDaysISO(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return getLocalISODate(d);
}

async function initDatabase() {
  // 1. Connect without database first to ensure DB exists
  const rootConn = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true
  });

  try {
    await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await rootConn.query(`USE \`${DB_NAME}\`;`);

    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await rootConn.query(schemaSql);

    // 2. Seed only if tables are empty
    const [[{ studentCount }]] = await rootConn.query('SELECT COUNT(*) AS studentCount FROM students');
    if (studentCount === 0) {
      const demoStudents = [
        ['STU2024001', 'Aarav Patel', 'aarav@college.edu', '9876543210', 'Computer Science', 'Sem 3', 'Male', ''],
        ['STU2024002', 'Priya Nair', 'priya@college.edu', '9876543211', 'Computer Science', 'Sem 3', 'Female', ''],
        ['STU2024003', 'Rohan Verma', 'rohan@college.edu', '9876543212', 'Computer Science', 'Sem 3', 'Male', ''],
        ['STU2024004', 'Ananya Iyer', 'ananya@college.edu', '9876543213', 'Computer Science', 'Sem 3', 'Female', ''],
        ['STU2024005', 'Vikram Singh', 'vikram@college.edu', '9876543214', 'Computer Science', 'Sem 5', 'Male', ''],
        ['STU2024006', 'Sneha Kulkarni', 'sneha@college.edu', '9876543215', 'Computer Science', 'Sem 5', 'Female', ''],
        ['STU2024007', 'Kabir Mehta', 'kabir@college.edu', '9876543216', 'Information Technology', 'Sem 3', 'Male', ''],
        ['STU2024008', 'Meera Joshi', 'meera@college.edu', '9876543217', 'Electronics & Comm.', 'Sem 3', 'Female', '']
      ];

      await rootConn.query(
        'INSERT INTO students (student_id, full_name, email, phone, department, semester, gender, profile_image) VALUES ?',
        [demoStudents]
      );
    }

    const [[{ subjectCount }]] = await rootConn.query('SELECT COUNT(*) AS subjectCount FROM subjects');
    if (subjectCount === 0) {
      const demoSubjects = [
        ['SUB301', 'CS301', 'Data Structures & Algorithms', 'Computer Science', 'Sem 3'],
        ['SUB302', 'CS302', 'Database Management Systems', 'Computer Science', 'Sem 3'],
        ['SUB303', 'CS303', 'Operating Systems', 'Computer Science', 'Sem 3'],
        ['SUB501', 'CS501', 'Computer Networks', 'Computer Science', 'Sem 5'],
        ['SUB304', 'IT301', 'Web Engineering', 'Information Technology', 'Sem 3'],
        ['SUB305', 'EC301', 'Digital Electronics', 'Electronics & Comm.', 'Sem 3']
      ];

      await rootConn.query(
        'INSERT INTO subjects (subject_id, subject_code, subject_name, department, semester) VALUES ?',
        [demoSubjects]
      );
    }

    const [[{ userCount }]] = await rootConn.query('SELECT COUNT(*) AS userCount FROM users');
    if (userCount === 0) {
      const adminHash = await bcrypt.hash('admin123', 10);
      const studentHash = await bcrypt.hash('student123', 10);

      await rootConn.query(
        'INSERT INTO users (role, name, email, password_hash, student_id, department, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ['ADMIN', 'Dr. Rajesh Sharma', 'admin@college.edu', adminHash, null, 'Academic Administration', '9876500001']
      );

      const [studentsRows] = await rootConn.query('SELECT student_id, full_name, email, department, phone FROM students');
      const studentUsers = studentsRows.map((s) => [
        'STUDENT',
        s.full_name,
        s.email,
        studentHash,
        s.student_id,
        s.department,
        s.phone
      ]);

      if (studentUsers.length > 0) {
        await rootConn.query(
          'INSERT INTO users (role, name, email, password_hash, student_id, department, phone) VALUES ?',
          [studentUsers]
        );
      }
    }

    const [[{ attCount }]] = await rootConn.query('SELECT COUNT(*) AS attCount FROM attendance');
    if (attCount === 0) {
      const records = [];
      const cseSem3Dates = [-14, -12, -10, -8, -6, -4, -2, -1, 0];

      cseSem3Dates.forEach((offset, idx) => {
        const d = shiftDaysISO(offset);
        records.push(['STU2024001', 'SUB301', d, idx === 3 ? 'Absent' : 'Present', 'Dr. Rajesh Sharma']);
        records.push(['STU2024002', 'SUB301', d, idx % 2 === 0 ? 'Absent' : 'Present', 'Dr. Rajesh Sharma']);
        records.push(['STU2024003', 'SUB301', d, idx === 5 ? 'Absent' : 'Present', 'Dr. Rajesh Sharma']);
        records.push(['STU2024004', 'SUB301', d, idx === 1 ? 'Absent' : 'Present', 'Dr. Rajesh Sharma']);

        if (offset < 0) {
          records.push(['STU2024001', 'SUB302', d, 'Present', 'Dr. Rajesh Sharma']);
          records.push(['STU2024002', 'SUB302', d, idx % 3 === 0 ? 'Present' : 'Absent', 'Dr. Rajesh Sharma']);
          records.push(['STU2024003', 'SUB302', d, idx === 2 ? 'Absent' : 'Present', 'Dr. Rajesh Sharma']);
          records.push(['STU2024004', 'SUB302', d, 'Present', 'Dr. Rajesh Sharma']);
        }

        if (offset < 0 && idx % 2 === 0) {
          records.push(['STU2024001', 'SUB303', d, 'Present', 'Dr. Rajesh Sharma']);
          records.push(['STU2024002', 'SUB303', d, 'Absent', 'Dr. Rajesh Sharma']);
          records.push(['STU2024003', 'SUB303', d, 'Present', 'Dr. Rajesh Sharma']);
          records.push(['STU2024004', 'SUB303', d, 'Present', 'Dr. Rajesh Sharma']);
        }
      });

      const now = new Date();
      const prev1 = getLocalISODate(new Date(now.getFullYear(), now.getMonth() - 1, 12));
      const prev2 = getLocalISODate(new Date(now.getFullYear(), now.getMonth() - 1, 18));
      [prev1, prev2].forEach((d, idx) => {
        records.push(['STU2024001', 'SUB301', d, 'Present', 'Dr. Rajesh Sharma']);
        records.push(['STU2024002', 'SUB301', d, idx === 0 ? 'Absent' : 'Present', 'Dr. Rajesh Sharma']);
        records.push(['STU2024003', 'SUB301', d, 'Present', 'Dr. Rajesh Sharma']);
        records.push(['STU2024004', 'SUB301', d, 'Present', 'Dr. Rajesh Sharma']);
      });

      [-5, -3, -1, 0].forEach((offset, idx) => {
        const d = shiftDaysISO(offset);
        records.push(['STU2024005', 'SUB501', d, idx === 1 ? 'Absent' : 'Present', 'Dr. Rajesh Sharma']);
        records.push(['STU2024006', 'SUB501', d, 'Present', 'Dr. Rajesh Sharma']);
      });

      [-4, -2, -1].forEach((offset, idx) => {
        const d = shiftDaysISO(offset);
        records.push(['STU2024007', 'SUB304', d, idx === 0 ? 'Absent' : 'Present', 'Dr. Rajesh Sharma']);
      });

      [-4, -2, 0].forEach((offset) => {
        const d = shiftDaysISO(offset);
        records.push(['STU2024008', 'SUB305', d, 'Present', 'Dr. Rajesh Sharma']);
      });

      await rootConn.query(
        'INSERT IGNORE INTO attendance (student_id, subject_id, attendance_date, status, marked_by) VALUES ?',
        [records]
      );
    }

    console.log(`MySQL database "${DB_NAME}" initialized and seeded successfully.`);
  } finally {
    await rootConn.end();
  }
}

if (require.main === module) {
  initDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Database initialization failed:', err.message);
      process.exit(1);
    });
}

module.exports = { initDatabase };
