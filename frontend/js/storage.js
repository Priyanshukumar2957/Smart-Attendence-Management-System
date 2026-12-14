/**
 * storage.js
 * Modular LocalStorage Data Management for Smart Attendance Management System
 * Keys: users, students, subjects, attendance, currentUser
 */

(function (window) {
  'use strict';

  const KEYS = {
    USERS: 'users',
    STUDENTS: 'students',
    SUBJECTS: 'subjects',
    ATTENDANCE: 'attendance',
    CURRENT_USER: 'currentUser'
  };

  const DEPARTMENTS = [
    'Computer Science',
    'Information Technology',
    'Electronics & Comm.',
    'Mechanical Engineering',
    'Civil Engineering'
  ];

  const SEMESTERS = [
    'Sem 1',
    'Sem 2',
    'Sem 3',
    'Sem 4',
    'Sem 5',
    'Sem 6',
    'Sem 7',
    'Sem 8'
  ];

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

  function getData(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return key === KEYS.CURRENT_USER ? null : [];
      return JSON.parse(raw);
    } catch (err) {
      console.error(`Failed to parse LocalStorage key "${key}":`, err);
      return key === KEYS.CURRENT_USER ? null : [];
    }
  }

  function saveData(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (err) {
      console.error(`Failed to save LocalStorage key "${key}":`, err);
      return false;
    }
  }

  function generateId(prefix) {
    const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
  }

  function addRecord(key, record) {
    const list = getData(key);
    list.push(record);
    saveData(key, list);
    return record;
  }

  function updateRecord(key, idField, idValue, updates) {
    const list = getData(key);
    let updatedItem = null;
    const nextList = list.map((item) => {
      if (String(item[idField]) === String(idValue)) {
        updatedItem = { ...item, ...updates };
        return updatedItem;
      }
      return item;
    });
    saveData(key, nextList);
    return updatedItem;
  }

  function deleteRecord(key, idField, idValue) {
    const list = getData(key);
    const filtered = list.filter((item) => String(item[idField]) !== String(idValue));
    saveData(key, filtered);
    return filtered.length !== list.length;
  }

  function findRecord(key, predicate) {
    const list = getData(key);
    return list.find(predicate) || null;
  }

  function buildAdditionalDemoStudent() {
    return {
      id: 'STU-109',
      studentId: 'STU2024009',
      fullName: 'Demo Student',
      email: 'student@gmail.com',
      phone: '0000000000',
      department: 'Computer Science',
      semester: 'Sem 3',
      gender: 'Other',
      profileImage: '',
      createdAt: new Date().toISOString()
    };
  }

  function buildDemoStudents() {
    return [
      {
        id: 'STU-101',
        studentId: 'STU2024001',
        fullName: 'Aarav Patel',
        email: 'aarav@college.edu',
        phone: '9876543210',
        department: 'Computer Science',
        semester: 'Sem 3',
        gender: 'Male',
        profileImage: '',
        createdAt: new Date().toISOString()
      },
      {
        id: 'STU-102',
        studentId: 'STU2024002',
        fullName: 'Priya Nair',
        email: 'priya@college.edu',
        phone: '9876543211',
        department: 'Computer Science',
        semester: 'Sem 3',
        gender: 'Female',
        profileImage: '',
        createdAt: new Date().toISOString()
      },
      {
        id: 'STU-103',
        studentId: 'STU2024003',
        fullName: 'Rohan Verma',
        email: 'rohan@college.edu',
        phone: '9876543212',
        department: 'Computer Science',
        semester: 'Sem 3',
        gender: 'Male',
        profileImage: '',
        createdAt: new Date().toISOString()
      },
      {
        id: 'STU-104',
        studentId: 'STU2024004',
        fullName: 'Ananya Iyer',
        email: 'ananya@college.edu',
        phone: '9876543213',
        department: 'Computer Science',
        semester: 'Sem 3',
        gender: 'Female',
        profileImage: '',
        createdAt: new Date().toISOString()
      },
      {
        id: 'STU-105',
        studentId: 'STU2024005',
        fullName: 'Vikram Singh',
        email: 'vikram@college.edu',
        phone: '9876543214',
        department: 'Computer Science',
        semester: 'Sem 5',
        gender: 'Male',
        profileImage: '',
        createdAt: new Date().toISOString()
      },
      {
        id: 'STU-106',
        studentId: 'STU2024006',
        fullName: 'Sneha Kulkarni',
        email: 'sneha@college.edu',
        phone: '9876543215',
        department: 'Computer Science',
        semester: 'Sem 5',
        gender: 'Female',
        profileImage: '',
        createdAt: new Date().toISOString()
      },
      {
        id: 'STU-107',
        studentId: 'STU2024007',
        fullName: 'Kabir Mehta',
        email: 'kabir@college.edu',
        phone: '9876543216',
        department: 'Information Technology',
        semester: 'Sem 3',
        gender: 'Male',
        profileImage: '',
        createdAt: new Date().toISOString()
      },
      {
        id: 'STU-108',
        studentId: 'STU2024008',
        fullName: 'Meera Joshi',
        email: 'meera@college.edu',
        phone: '9876543217',
        department: 'Electronics & Comm.',
        semester: 'Sem 3',
        gender: 'Female',
        profileImage: '',
        createdAt: new Date().toISOString()
      },
      buildAdditionalDemoStudent()
    ];
  }

  function buildDemoSubjects() {
    return [
      {
        id: 'SUB-301',
        subjectId: 'SUB301',
        subjectName: 'Data Structures & Algorithms',
        subjectCode: 'CS301',
        department: 'Computer Science',
        semester: 'Sem 3'
      },
      {
        id: 'SUB-302',
        subjectId: 'SUB302',
        subjectName: 'Database Management Systems',
        subjectCode: 'CS302',
        department: 'Computer Science',
        semester: 'Sem 3'
      },
      {
        id: 'SUB-303',
        subjectId: 'SUB303',
        subjectName: 'Operating Systems',
        subjectCode: 'CS303',
        department: 'Computer Science',
        semester: 'Sem 3'
      },
      {
        id: 'SUB-501',
        subjectId: 'SUB501',
        subjectName: 'Computer Networks',
        subjectCode: 'CS501',
        department: 'Computer Science',
        semester: 'Sem 5'
      },
      {
        id: 'SUB-304',
        subjectId: 'SUB304',
        subjectName: 'Web Engineering',
        subjectCode: 'IT301',
        department: 'Information Technology',
        semester: 'Sem 3'
      },
      {
        id: 'SUB-305',
        subjectId: 'SUB305',
        subjectName: 'Digital Electronics',
        subjectCode: 'EC301',
        department: 'Electronics & Comm.',
        semester: 'Sem 3'
      }
    ];
  }

  function buildDemoUsers(students) {
    const users = [
      {
        id: 'USR-ADMIN-1',
        role: 'ADMIN',
        name: 'Dr. Rajesh Sharma',
        email: 'admin@college.edu',
        password: 'admin123',
        department: 'Academic Administration',
        phone: '9876500001'
      }
    ];

    students.forEach((stu) => {
      users.push({
        id: `USR-${stu.studentId}`,
        role: 'STUDENT',
        studentRecordId: stu.id,
        studentId: stu.studentId,
        name: stu.fullName,
        email: stu.email,
        password: 'student123',
        department: stu.department,
        semester: stu.semester
      });
    });

    return users;
  }

  function buildDemoAttendance() {
    const records = [];
    let counter = 1;

    function pushEntry(studentId, subjectId, date, status) {
      records.push({
        id: `ATT-${String(counter++).padStart(4, '0')}`,
        studentId,
        subjectId,
        date,
        status,
        markedBy: 'Dr. Rajesh Sharma',
        updatedAt: new Date().toISOString()
      });
    }

    // CSE Sem 3 students: STU2024001 (high), STU2024002 (low <75%), STU2024003, STU2024004
    const cseSem3Dates = [-14, -12, -10, -8, -6, -4, -2, -1, 0];
    cseSem3Dates.forEach((offset, idx) => {
      const dateStr = shiftDaysISO(offset);

      // CS301 on every date including today
      pushEntry('STU2024001', 'SUB301', dateStr, idx === 3 ? 'Absent' : 'Present');
      pushEntry('STU2024002', 'SUB301', dateStr, idx % 2 === 0 ? 'Absent' : 'Present');
      pushEntry('STU2024003', 'SUB301', dateStr, idx === 5 ? 'Absent' : 'Present');
      pushEntry('STU2024004', 'SUB301', dateStr, idx === 1 ? 'Absent' : 'Present');

      // CS302 on past dates (leaving today open for live marking demo)
      if (offset < 0) {
        pushEntry('STU2024001', 'SUB302', dateStr, 'Present');
        pushEntry('STU2024002', 'SUB302', dateStr, idx % 3 === 0 ? 'Present' : 'Absent');
        pushEntry('STU2024003', 'SUB302', dateStr, idx === 2 ? 'Absent' : 'Present');
        pushEntry('STU2024004', 'SUB302', dateStr, 'Present');
      }

      // CS303 on alternating past dates
      if (offset < 0 && idx % 2 === 0) {
        pushEntry('STU2024001', 'SUB303', dateStr, 'Present');
        pushEntry('STU2024002', 'SUB303', dateStr, 'Absent');
        pushEntry('STU2024003', 'SUB303', dateStr, 'Present');
        pushEntry('STU2024004', 'SUB303', dateStr, 'Present');
      }
    });

    // Previous month sample records for monthly chart depth
    const now = new Date();
    const prevMonth1 = getLocalISODate(new Date(now.getFullYear(), now.getMonth() - 1, 12));
    const prevMonth2 = getLocalISODate(new Date(now.getFullYear(), now.getMonth() - 1, 18));
    [prevMonth1, prevMonth2].forEach((d, idx) => {
      pushEntry('STU2024001', 'SUB301', d, 'Present');
      pushEntry('STU2024002', 'SUB301', d, idx === 0 ? 'Absent' : 'Present');
      pushEntry('STU2024003', 'SUB301', d, 'Present');
      pushEntry('STU2024004', 'SUB301', d, 'Present');
    });

    // CSE Sem 5
    [-5, -3, -1, 0].forEach((offset, idx) => {
      const dateStr = shiftDaysISO(offset);
      pushEntry('STU2024005', 'SUB501', dateStr, idx === 1 ? 'Absent' : 'Present');
      pushEntry('STU2024006', 'SUB501', dateStr, 'Present');
    });

    // IT Sem 3
    [-4, -2, -1].forEach((offset, idx) => {
      const dateStr = shiftDaysISO(offset);
      pushEntry('STU2024007', 'SUB304', dateStr, idx === 0 ? 'Absent' : 'Present');
    });

    // ECE Sem 3
    [-4, -2, 0].forEach((offset) => {
      const dateStr = shiftDaysISO(offset);
      pushEntry('STU2024008', 'SUB305', dateStr, 'Present');
    });

    return records;
  }

  /**
   * Seed missing demo data and reconcile demo accounts without replacing saved passwords.
   */
  function initDemoData() {
    let students = null;

    if (localStorage.getItem(KEYS.STUDENTS) === null) {
      students = buildDemoStudents();
      saveData(KEYS.STUDENTS, students);
    } else {
      students = getData(KEYS.STUDENTS);
    }
    if (!Array.isArray(students)) {
      students = buildDemoStudents();
      saveData(KEYS.STUDENTS, students);
    }

    const additionalDemoStudent = buildAdditionalDemoStudent();
    const hasAdditionalDemoStudent = students.some((student) =>
      student &&
      (student.studentId === additionalDemoStudent.studentId ||
        String(student.email || '').trim().toLowerCase() === additionalDemoStudent.email)
    );
    if (!hasAdditionalDemoStudent) {
      students.push(additionalDemoStudent);
      saveData(KEYS.STUDENTS, students);
    }

    if (localStorage.getItem(KEYS.SUBJECTS) === null) {
      saveData(KEYS.SUBJECTS, buildDemoSubjects());
    }

    let users = getData(KEYS.USERS);
    if (!Array.isArray(users)) {
      users = [];
    }

    // Reconcile accounts with student records. This repairs partially initialized
    // or older LocalStorage data without overwriting existing passwords.
    const demoAdmin = buildDemoUsers(students).find((u) => u.role === 'ADMIN');
    const adminIndex = users.findIndex((u) =>
      u &&
      u.role === 'ADMIN' &&
      String(u.email || '').trim().toLowerCase() === 'admin@college.edu'
    );
    if (adminIndex < 0) {
      users.push(demoAdmin);
    } else if (!users[adminIndex].password) {
      users[adminIndex] = { ...users[adminIndex], password: demoAdmin.password };
    }

    students.forEach((student) => {
      const defaultPassword = student.studentId === 'STU2024009' ? 'student@123' : 'student123';
      const existingIndex = users.findIndex((u) =>
        u &&
        u.role === 'STUDENT' &&
        (u.studentRecordId === student.id || u.studentId === student.studentId)
      );

      if (existingIndex >= 0) {
        users[existingIndex] = {
          ...users[existingIndex],
          studentRecordId: student.id,
          studentId: student.studentId,
          name: student.fullName,
          email: student.email,
          password: users[existingIndex].password || defaultPassword,
          department: student.department,
          semester: student.semester
        };
      } else {
        users.push({
          id: `USR-${student.studentId}`,
          role: 'STUDENT',
          studentRecordId: student.id,
          studentId: student.studentId,
          name: student.fullName,
          email: student.email,
          password: defaultPassword,
          department: student.department,
          semester: student.semester
        });
      }
    });

    if (localStorage.getItem(KEYS.USERS) === null || users.length > 0) {
      saveData(KEYS.USERS, users);
    }

    if (localStorage.getItem(KEYS.ATTENDANCE) === null) {
      saveData(KEYS.ATTENDANCE, buildDemoAttendance());
    }
  }

  /**
   * Keep users collection synchronized when a student is added or updated.
   */
  function syncStudentUser(student, password) {
    const users = getData(KEYS.USERS);
    const idx = users.findIndex(
      (u) => u.role === 'STUDENT' && (u.studentRecordId === student.id || u.studentId === student.studentId)
    );

    if (idx >= 0) {
      users[idx] = {
        ...users[idx],
        studentRecordId: student.id,
        studentId: student.studentId,
        name: student.fullName,
        email: student.email,
        department: student.department,
        semester: student.semester,
        ...(password ? { password } : {})
      };
    } else {
      users.push({
        id: `USR-${student.studentId}`,
        role: 'STUDENT',
        studentRecordId: student.id,
        studentId: student.studentId,
        name: student.fullName,
        email: student.email,
        password: password || 'student123',
        department: student.department,
        semester: student.semester
      });
    }

    saveData(KEYS.USERS, users);
  }

  function removeStudentUser(studentId) {
    const users = getData(KEYS.USERS);
    const nextUsers = users.filter(
      (u) => !(u.role === 'STUDENT' && u.studentId === studentId)
    );
    saveData(KEYS.USERS, nextUsers);
  }

  window.StorageService = {
    KEYS,
    DEPARTMENTS,
    SEMESTERS,
    getLocalISODate,
    getData,
    saveData,
    addRecord,
    updateRecord,
    deleteRecord,
    findRecord,
    generateId,
    initDemoData,
    syncStudentUser,
    removeStudentUser
  };
})(window);
