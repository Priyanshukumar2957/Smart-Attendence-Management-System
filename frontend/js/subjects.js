/**
 * subjects.js
 * CRUD for Subject Management backed by Express + MySQL API
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await window.AuthService.requireAuth('ADMIN');
    if (!user) return;

    window.Utils.initShell(user);

    const { DEPARTMENTS, SEMESTERS } = window.StorageService;
    const {
      escapeHtml,
      showToast,
      openModal,
      closeModal,
      showConfirmModal,
      populateSelect
    } = window.Utils;

    const searchInput = document.getElementById('subjectSearch');
    const deptFilter = document.getElementById('filterSubjectDept');
    const semFilter = document.getElementById('filterSubjectSem');
    const tableBody = document.getElementById('subjectsTableBody');
    const countBadge = document.getElementById('subjectCountBadge');
    const addBtn = document.getElementById('addSubjectBtn');

    const form = document.getElementById('subjectForm');
    const modalTitle = document.getElementById('subjectModalTitle');
    const formError = document.getElementById('subjectFormError');
    const hiddenId = document.getElementById('editSubjectRecordId');
    const inputSubjectId = document.getElementById('subSubjectId');
    const inputSubjectName = document.getElementById('subSubjectName');
    const inputSubjectCode = document.getElementById('subSubjectCode');
    const inputDepartment = document.getElementById('subDepartment');
    const inputSemester = document.getElementById('subSemester');

    let currentSubjects = [];

    populateSelect(deptFilter, DEPARTMENTS, 'All Departments');
    populateSelect(semFilter, SEMESTERS, 'All Semesters');
    populateSelect(inputDepartment, DEPARTMENTS, 'Select Department');
    populateSelect(inputSemester, SEMESTERS, 'Select Semester');

    async function renderSubjectsTable() {
      const params = new URLSearchParams();
      if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
      if (deptFilter.value) params.set('department', deptFilter.value);
      if (semFilter.value) params.set('semester', semFilter.value);

      try {
        currentSubjects = await window.ApiClient.get(`/api/subjects?${params.toString()}`);
      } catch (err) {
        showToast(err.message || 'Failed to load subjects.', 'error');
        return;
      }

      countBadge.textContent = `${currentSubjects.length} subject${currentSubjects.length === 1 ? '' : 's'}`;

      if (currentSubjects.length === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="6">
              <div class="empty-state">
                <h4>No subjects found</h4>
                <p>Try clearing filters or add a new subject.</p>
              </div>
            </td>
          </tr>
        `;
        return;
      }

      tableBody.innerHTML = currentSubjects.map((sub) => `
        <tr>
          <td><span class="font-semibold">${escapeHtml(sub.subjectId)}</span></td>
          <td><span class="badge badge-neutral">${escapeHtml(sub.subjectCode)}</span></td>
          <td class="font-medium">${escapeHtml(sub.subjectName)}</td>
          <td>${escapeHtml(sub.department)}</td>
          <td><span class="badge badge-info">${escapeHtml(sub.semester)}</span></td>
          <td>
            <div style="display:flex;gap:0.4rem;">
              <button type="button" class="btn btn-outline btn-sm" data-edit-id="${sub.id}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-id="${sub.id}">Delete</button>
            </div>
          </td>
        </tr>
      `).join('');

      tableBody.querySelectorAll('[data-edit-id]').forEach((btn) => {
        btn.addEventListener('click', () => openEditSubject(Number(btn.getAttribute('data-edit-id'))));
      });

      tableBody.querySelectorAll('[data-delete-id]').forEach((btn) => {
        btn.addEventListener('click', () => confirmDeleteSubject(Number(btn.getAttribute('data-delete-id'))));
      });
    }

    function resetForm() {
      form.reset();
      hiddenId.value = '';
      formError.classList.add('hidden');
    }

    addBtn.addEventListener('click', () => {
      resetForm();
      inputSubjectId.value = `SUB${301 + currentSubjects.length}`;
      modalTitle.textContent = 'Add New Subject';
      openModal('subjectModal');
    });

    function openEditSubject(id) {
      const sub = currentSubjects.find((s) => s.id === id);
      if (!sub) return;

      resetForm();
      modalTitle.textContent = 'Edit Subject';
      hiddenId.value = String(sub.id);
      inputSubjectId.value = sub.subjectId;
      inputSubjectName.value = sub.subjectName;
      inputSubjectCode.value = sub.subjectCode;
      inputDepartment.value = sub.department;
      inputSemester.value = sub.semester;
      openModal('subjectModal');
    }

    function confirmDeleteSubject(id) {
      const sub = currentSubjects.find((s) => s.id === id);
      if (!sub) return;

      showConfirmModal({
        title: 'Delete Subject',
        message: `Are you sure you want to delete "${sub.subjectName}" (${sub.subjectCode})? Associated attendance records for this subject will also be removed.`,
        confirmText: 'Delete Subject',
        onConfirm: async () => {
          try {
            await window.ApiClient.del(`/api/subjects/${id}`);
            showToast(`Subject "${sub.subjectName}" deleted.`, 'success');
            await renderSubjectsTable();
          } catch (err) {
            showToast(err.message || 'Failed to delete subject.', 'error');
          }
        }
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      formError.classList.add('hidden');

      const recordId = hiddenId.value;
      const subjectId = inputSubjectId.value.trim().toUpperCase();
      const subjectName = inputSubjectName.value.trim();
      const subjectCode = inputSubjectCode.value.trim().toUpperCase();
      const department = inputDepartment.value;
      const semester = inputSemester.value;

      if (!subjectId || !subjectName || !subjectCode || !department || !semester) {
        formError.textContent = 'All subject fields are required.';
        formError.classList.remove('hidden');
        return;
      }

      const payload = { subjectId, subjectCode, subjectName, department, semester };

      try {
        if (recordId) {
          await window.ApiClient.put(`/api/subjects/${recordId}`, payload);
          showToast(`Subject "${subjectName}" updated.`, 'success');
        } else {
          await window.ApiClient.post('/api/subjects', payload);
          showToast(`Subject "${subjectName}" added.`, 'success');
        }
        closeModal('subjectModal');
        await renderSubjectsTable();
      } catch (err) {
        formError.textContent = err.message || 'Failed to save subject.';
        formError.classList.remove('hidden');
      }
    });

    document.querySelectorAll('[data-close-subject-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal('subjectModal'));
    });

    searchInput.addEventListener('input', renderSubjectsTable);
    deptFilter.addEventListener('change', renderSubjectsTable);
    semFilter.addEventListener('change', renderSubjectsTable);

    await renderSubjectsTable();
  });
})();
