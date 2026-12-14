/**
 * attendance.js
 * Handles Mark Attendance & Attendance History backed by Express + MySQL API
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await window.AuthService.requireAuth('ADMIN');
    if (!user) return;

    window.Utils.initShell(user);

    if (document.getElementById('markAttendancePage')) {
      await initMarkAttendance();
    }

    if (document.getElementById('attendanceHistoryPage')) {
      await initAttendanceHistory();
    }
  });

  async function initMarkAttendance() {
    const { DEPARTMENTS, SEMESTERS, getLocalISODate } = window.StorageService;
    const { escapeHtml, renderAvatarHtml, showToast, populateSelect } = window.Utils;

    const deptEl = document.getElementById('attDept');
    const semEl = document.getElementById('attSem');
    const subjectEl = document.getElementById('attSubject');
    const dateEl = document.getElementById('attDate');
    const loadBtn = document.getElementById('loadStudentsBtn');
    const markAllPresentBtn = document.getElementById('markAllPresentBtn');
    const resetBtn = document.getElementById('resetAttendanceBtn');
    const saveBtn = document.getElementById('saveAttendanceBtn');
    const tableBody = document.getElementById('markTableBody');
    const summaryText = document.getElementById('markSummaryText');
    const existingBanner = document.getElementById('existingAttendanceBanner');

    populateSelect(deptEl, DEPARTMENTS, 'Select Department');
    populateSelect(semEl, SEMESTERS, 'Select Semester');
    dateEl.value = getLocalISODate();

    let allSubjects = [];
    try {
      const [allStudents, subjects] = await Promise.all([
        window.ApiClient.get('/api/students'),
        window.ApiClient.get('/api/subjects')
      ]);
      allSubjects = subjects;
      if (allStudents.length > 0) {
        deptEl.value = allStudents[0].department;
        semEl.value = allStudents[0].semester;
      }
    } catch (err) {
      showToast(err.message || 'Failed to load initial data.', 'error');
    }

    let currentRoster = [];
    let statusMap = {};

    function populateSubjectsForFilter() {
      const dept = deptEl.value;
      const sem = semEl.value;
      const matching = allSubjects.filter((s) => (!dept || s.department === dept) && (!sem || s.semester === sem));
      const options = matching.map((s) => ({
        value: s.subjectId,
        label: `${s.subjectCode} — ${s.subjectName}`
      }));

      populateSelect(subjectEl, options, matching.length ? 'Select Subject' : 'No subjects for this Dept/Sem');
      if (matching.length > 0 && !matching.some((m) => m.subjectId === subjectEl.value)) {
        subjectEl.value = matching[0].subjectId;
      }
    }

    function updateSummary() {
      const total = currentRoster.length;
      let present = 0;
      let absent = 0;
      currentRoster.forEach((stu) => {
        if (statusMap[stu.studentId] === 'Present') present += 1;
        else if (statusMap[stu.studentId] === 'Absent') absent += 1;
      });
      const marked = present + absent;
      summaryText.textContent = `Total: ${total} | Marked: ${marked}/${total} | Present: ${present} | Absent: ${absent}`;
    }

    function renderRosterTable() {
      if (!deptEl.value || !semEl.value) {
        tableBody.innerHTML = `
          <tr><td colspan="5"><div class="empty-state"><h4>Select Department and Semester</h4><p>Choose a department, semester, subject, and date to load students.</p></div></td></tr>
        `;
        existingBanner.classList.add('hidden');
        updateSummary();
        return;
      }

      if (currentRoster.length === 0) {
        tableBody.innerHTML = `
          <tr><td colspan="5"><div class="empty-state"><h4>No matching students</h4><p>No students are enrolled in ${escapeHtml(deptEl.value)} (${escapeHtml(semEl.value)}).</p></div></td></tr>
        `;
        existingBanner.classList.add('hidden');
        updateSummary();
        return;
      }

      tableBody.innerHTML = currentRoster.map((stu, idx) => {
        const st = statusMap[stu.studentId];
        let badgeHtml = '<span class="badge badge-neutral">Unmarked</span>';
        if (st === 'Present') badgeHtml = '<span class="badge badge-success">Present</span>';
        if (st === 'Absent') badgeHtml = '<span class="badge badge-danger">Absent</span>';

        return `
          <tr>
            <td>${idx + 1}</td>
            <td><span class="font-semibold">${escapeHtml(stu.studentId)}</span></td>
            <td>
              <div style="display:flex;align-items:center;gap:0.65rem;">
                ${renderAvatarHtml(stu.fullName, stu.profileImage)}
                <div>
                  <div class="font-semibold">${escapeHtml(stu.fullName)}</div>
                  <div class="text-muted" style="font-size:0.75rem;">${escapeHtml(stu.email)}</div>
                </div>
              </div>
            </td>
            <td>${badgeHtml}</td>
            <td>
              <div class="status-toggle" role="group" aria-label="Attendance status for ${escapeHtml(stu.fullName)}">
                <button type="button" class="${st === 'Present' ? 'active-present' : ''}" data-mark="${escapeHtml(stu.studentId)}" data-status="Present">Present</button>
                <button type="button" class="${st === 'Absent' ? 'active-absent' : ''}" data-mark="${escapeHtml(stu.studentId)}" data-status="Absent">Absent</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      tableBody.querySelectorAll('[data-mark]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sid = btn.getAttribute('data-mark');
          const status = btn.getAttribute('data-status');
          statusMap[sid] = status;
          renderRosterTable();
        });
      });

      updateSummary();
    }

    async function loadStudentsForSelection() {
      const dept = deptEl.value;
      const sem = semEl.value;
      const subjectId = subjectEl.value;
      const date = dateEl.value;

      if (!dept || !sem) {
        currentRoster = [];
        statusMap = {};
        renderRosterTable();
        return;
      }

      try {
        const stuParams = new URLSearchParams({ department: dept, semester: sem });
        currentRoster = await window.ApiClient.get(`/api/students?${stuParams.toString()}`);
        statusMap = {};

        let hasExisting = false;
        if (subjectId && date && currentRoster.length > 0) {
          const attParams = new URLSearchParams({ subjectId, date, department: dept, semester: sem });
          const existingList = await window.ApiClient.get(`/api/attendance?${attParams.toString()}`);
          currentRoster.forEach((stu) => {
            const match = existingList.find((a) => a.studentId === stu.studentId);
            if (match) {
              statusMap[stu.studentId] = match.status;
              hasExisting = true;
            } else {
              statusMap[stu.studentId] = null;
            }
          });
        } else {
          currentRoster.forEach((stu) => {
            statusMap[stu.studentId] = null;
          });
        }

        if (hasExisting) existingBanner.classList.remove('hidden');
        else existingBanner.classList.add('hidden');

        renderRosterTable();
      } catch (err) {
        showToast(err.message || 'Failed to load student roster.', 'error');
      }
    }

    deptEl.addEventListener('change', () => {
      populateSubjectsForFilter();
      loadStudentsForSelection();
    });

    semEl.addEventListener('change', () => {
      populateSubjectsForFilter();
      loadStudentsForSelection();
    });

    subjectEl.addEventListener('change', loadStudentsForSelection);
    dateEl.addEventListener('change', loadStudentsForSelection);
    loadBtn.addEventListener('click', loadStudentsForSelection);

    markAllPresentBtn.addEventListener('click', () => {
      if (currentRoster.length === 0) {
        showToast('No students loaded to mark.', 'warning');
        return;
      }
      currentRoster.forEach((stu) => {
        statusMap[stu.studentId] = 'Present';
      });
      renderRosterTable();
      showToast('All loaded students marked as Present.', 'info');
    });

    resetBtn.addEventListener('click', () => {
      if (currentRoster.length === 0) return;
      currentRoster.forEach((stu) => {
        statusMap[stu.studentId] = null;
      });
      renderRosterTable();
      showToast('Attendance selection reset.', 'info');
    });

    saveBtn.addEventListener('click', async () => {
      const subjectId = subjectEl.value;
      const date = dateEl.value;

      if (!deptEl.value || !semEl.value) {
        showToast('Please select department and semester.', 'error');
        return;
      }
      if (!subjectId) {
        showToast('Please select a subject before saving attendance.', 'error');
        return;
      }
      if (!date) {
        showToast('Please select an attendance date.', 'error');
        return;
      }
      if (currentRoster.length === 0) {
        showToast('No students found for the selected department and semester.', 'error');
        return;
      }

      const unmarked = currentRoster.filter(
        (stu) => statusMap[stu.studentId] !== 'Present' && statusMap[stu.studentId] !== 'Absent'
      );
      if (unmarked.length > 0) {
        showToast(
          `Please mark Present or Absent for all students (${unmarked.length} unmarked).`,
          'error'
        );
        return;
      }

      try {
        const records = currentRoster.map((stu) => ({
          studentId: stu.studentId,
          status: statusMap[stu.studentId]
        }));
        const res = await window.ApiClient.post('/api/attendance/bulk', { subjectId, date, records });
        existingBanner.classList.remove('hidden');

        if (res.updatedCount > 0 && res.createdCount === 0) {
          showToast(`Updated ${res.updatedCount} existing attendance record(s) for ${date}.`, 'success');
        } else {
          showToast(`Saved ${res.total} attendance record(s) for ${date}.`, 'success');
        }
      } catch (err) {
        showToast(err.message || 'Failed to save attendance.', 'error');
      }
    });

    populateSubjectsForFilter();
    await loadStudentsForSelection();
  }

  async function initAttendanceHistory() {
    const { DEPARTMENTS, SEMESTERS } = window.StorageService;
    const {
      escapeHtml,
      formatDateDisplay,
      showToast,
      showConfirmModal,
      populateSelect
    } = window.Utils;

    const searchInput = document.getElementById('histSearch');
    const dateFilter = document.getElementById('histDate');
    const subjectFilter = document.getElementById('histSubject');
    const deptFilter = document.getElementById('histDept');
    const semFilter = document.getElementById('histSem');
    const clearFiltersBtn = document.getElementById('clearHistFilters');
    const tableBody = document.getElementById('historyTableBody');

    const totalCountEl = document.getElementById('histTotalCount');
    const presentCountEl = document.getElementById('histPresentCount');
    const absentCountEl = document.getElementById('histAbsentCount');

    populateSelect(deptFilter, DEPARTMENTS, 'All Departments');
    populateSelect(semFilter, SEMESTERS, 'All Semesters');

    try {
      const subjects = await window.ApiClient.get('/api/subjects');
      populateSelect(
        subjectFilter,
        subjects.map((s) => ({ value: s.subjectId, label: `${s.subjectCode} — ${s.subjectName}` })),
        'All Subjects'
      );
    } catch (err) {
      showToast(err.message || 'Failed to load subjects.', 'error');
    }

    async function renderHistoryTable() {
      const params = new URLSearchParams();
      if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
      if (dateFilter.value) params.set('date', dateFilter.value);
      if (subjectFilter.value) params.set('subjectId', subjectFilter.value);
      if (deptFilter.value) params.set('department', deptFilter.value);
      if (semFilter.value) params.set('semester', semFilter.value);

      let joined = [];
      try {
        joined = await window.ApiClient.get(`/api/attendance?${params.toString()}`);
      } catch (err) {
        showToast(err.message || 'Failed to load attendance history.', 'error');
        return;
      }

      const presentCount = joined.filter((r) => r.status === 'Present').length;
      const absentCount = joined.filter((r) => r.status === 'Absent').length;

      totalCountEl.textContent = joined.length;
      presentCountEl.textContent = presentCount;
      absentCountEl.textContent = absentCount;

      if (joined.length === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="7">
              <div class="empty-state">
                <h4>No attendance records found</h4>
                <p>Try clearing filters or mark new attendance first.</p>
              </div>
            </td>
          </tr>
        `;
        return;
      }

      tableBody.innerHTML = joined.map((row) => `
        <tr>
          <td>${escapeHtml(formatDateDisplay(row.date))}</td>
          <td><span class="font-semibold">${escapeHtml(row.studentId)}</span></td>
          <td>${escapeHtml(row.studentName)}</td>
          <td>
            <div>${escapeHtml(row.department)}</div>
            <div class="text-muted" style="font-size:0.75rem;">${escapeHtml(row.semester)}</div>
          </td>
          <td>${escapeHtml(row.subjectCode)} &bull; ${escapeHtml(row.subjectName)}</td>
          <td>
            <span class="badge ${row.status === 'Present' ? 'badge-success' : 'badge-danger'}">
              ${escapeHtml(row.status)}
            </span>
          </td>
          <td>
            <div style="display:flex;gap:0.4rem;">
              <button type="button" class="btn btn-outline btn-sm" data-toggle-id="${row.id}" data-next-status="${row.status === 'Present' ? 'Absent' : 'Present'}">
                Mark ${row.status === 'Present' ? 'Absent' : 'Present'}
              </button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-id="${row.id}">Delete</button>
            </div>
          </td>
        </tr>
      `).join('');

      tableBody.querySelectorAll('[data-toggle-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const recId = btn.getAttribute('data-toggle-id');
          const nextStatus = btn.getAttribute('data-next-status');
          try {
            await window.ApiClient.patch(`/api/attendance/${recId}`, { status: nextStatus });
            showToast('Attendance status updated.', 'success');
            await renderHistoryTable();
          } catch (err) {
            showToast(err.message || 'Failed to update status.', 'error');
          }
        });
      });

      tableBody.querySelectorAll('[data-delete-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const recId = btn.getAttribute('data-delete-id');
          showConfirmModal({
            title: 'Delete Attendance Record',
            message: 'Are you sure you want to delete this attendance record?',
            confirmText: 'Delete Record',
            onConfirm: async () => {
              try {
                await window.ApiClient.del(`/api/attendance/${recId}`);
                showToast('Attendance record deleted.', 'success');
                await renderHistoryTable();
              } catch (err) {
                showToast(err.message || 'Failed to delete record.', 'error');
              }
            }
          });
        });
      });
    }

    clearFiltersBtn.addEventListener('click', () => {
      searchInput.value = '';
      dateFilter.value = '';
      subjectFilter.value = '';
      deptFilter.value = '';
      semFilter.value = '';
      renderHistoryTable();
    });

    [searchInput, dateFilter, subjectFilter, deptFilter, semFilter].forEach((el) => {
      el.addEventListener('input', renderHistoryTable);
      el.addEventListener('change', renderHistoryTable);
    });

    await renderHistoryTable();
  }
})();
