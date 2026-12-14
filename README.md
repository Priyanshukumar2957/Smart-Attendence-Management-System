# EduTrack — Smart Attendance Management System

A full-stack web application for managing college student attendance, subjects, and academic attendance reports with role-based portals for Administrators/Teachers and Students.

## Tech Stack

- **Backend**: Node.js, Express (`express`), MySQL (`mysql2`), JWT authentication (`jsonwebtoken`), password hashing (`bcryptjs`), file uploads (`multer`), environment config (`dotenv`)
- **Frontend**: HTML5, CSS3, Vanilla ES6+ JavaScript
- **Database**: MySQL (`smart_attendance` schema)

## Features

### Admin / Teacher Portal
- **Dashboard**: Overview metrics, attendance trends, and department/subject insights
- **Student Management**: Add, update, and remove student records with optional profile image uploads
- **Subject Management**: Create, edit, and delete subjects across departments and semesters
- **Mark Attendance**: Bulk daily attendance marking per subject and date
- **Attendance History**: Filter, update, or remove historical attendance records
- **Reports & Export**: Summary analytics, low-attendance tracking, and CSV report export
- **Profile Management**: Update profile details, profile picture, and password

### Student Portal
- **Dashboard**: Overall attendance percentage, low-attendance alerts, and recent activity
- **My Attendance**: Calendar/record view of personal attendance entries
- **Subject-wise Attendance**: Detailed attendance breakdown per subject
- **Profile Management**: Update personal profile details, avatar, and password

## Project Structure

```text
smart-attendance-management-system/
├── backend/
│   ├── config/
│   │   └── db.js                  # MySQL connection pool
│   ├── db/
│   │   ├── initDb.js              # Database creation, schema migration, and initial seeding
│   │   └── schema.sql             # SQL table definitions
│   ├── middleware/
│   │   ├── authMiddleware.js      # JWT verification and role guards
│   │   └── uploadMiddleware.js    # Multer image upload handling
│   ├── routes/
│   │   ├── attendanceRoutes.js    # Attendance CRUD & bulk marking
│   │   ├── authRoutes.js          # Admin & student login, /me
│   │   ├── profileRoutes.js       # Current user profile & password updates
│   │   ├── reportRoutes.js        # Dashboard stats, summaries, CSV export
│   │   ├── studentRoutes.js       # Student CRUD
│   │   └── subjectRoutes.js       # Subject CRUD
│   └── server.js                  # Express app & static frontend serving
├── frontend/
│   ├── assets/                    # Icons and images
│   ├── css/                       # Stylesheets (style, landing, auth, dashboard, responsive)
│   ├── js/                        # Frontend API client and page scripts
│   ├── pages/                     # Admin & student HTML pages
│   └── index.html                 # Landing page
├── uploads/                       # Uploaded profile images (gitignored)
├── .env.example                   # Environment variable template
├── .gitignore
└── package.json
```

## Prerequisites

- **Node.js** (v18+ recommended, supports `--watch` for `npm run dev`)
- **MySQL** (running locally or accessible over TCP)

## Getting Started

1. **Clone the repository**
   ```bash
   git clone https://github.com/Priyanshukumar2957/Smart-Attendence-Management-System.git
   cd Smart-Attendence-Management-System
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**

   Copy `.env.example` to `.env` and fill in your local MySQL credentials and JWT secret:
   ```bash
   cp .env.example .env
   ```
   ```env
   PORT=5500
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=smart_attendance
   JWT_SECRET=your_jwt_secret_key
   JWT_EXPIRES_IN=1d
   ```

4. **Initialize the database**
   ```bash
   npm run init-db
   ```
   This creates the `smart_attendance` database (if missing), executes `backend/db/schema.sql`, and seeds initial records when tables are empty.

5. **Run the server**
   ```bash
   npm start
   ```
   For development with auto-reload:
   ```bash
   npm run dev
   ```
   Open **http://localhost:5500/** in your browser.

## Database Schema

Defined in `backend/db/schema.sql`:

- `students`: Student profile metadata (`student_id`, `full_name`, `email`, `phone`, `department`, `semester`, `gender`, `profile_image`)
- `users`: Authentication accounts (`role` `ADMIN` | `STUDENT`, `name`, `email`, `password_hash`, `student_id`)
- `subjects`: Course subjects (`subject_id`, `subject_code`, `subject_name`, `department`, `semester`)
- `attendance`: Attendance entries (`student_id`, `subject_id`, `attendance_date`, `status` `Present` | `Absent`, `marked_by`)

## API Endpoints

| Group | Endpoints |
| :--- | :--- |
| Health | `GET /api/health` |
| Auth | `POST /api/auth/admin/login`, `POST /api/auth/student/login`, `GET /api/auth/me` |
| Students | `GET /api/students`, `POST /api/students`, `PUT /api/students/:id`, `DELETE /api/students/:id` |
| Subjects | `GET /api/subjects`, `POST /api/subjects`, `PUT /api/subjects/:id`, `DELETE /api/subjects/:id` |
| Attendance | `GET /api/attendance`, `POST /api/attendance/bulk`, `PATCH /api/attendance/:id`, `DELETE /api/attendance/:id` |
| Reports | `GET /api/reports/public-stats`, `GET /api/reports/admin-dashboard`, `GET /api/reports/summary`, `GET /api/reports/export/csv`, `GET /api/reports/student-dashboard` |
| Profile | `GET /api/profile`, `PUT /api/profile`, `PUT /api/profile/password` |

## License

MIT
