/**
 * students.js
 * Complete CRUD for Student Management backed by Express + MySQL API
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
      renderAvatarHtml,
      showToast,
      openModal,
      closeModal,
      showConfirmModal,
      populateSelect
    } = window.Utils;

    const searchInput = document.getElementById('studentSearch');
    const deptFilter = document.getElementById('filterDepartment');
    const semFilter = document.getElementById('filterSemester');
    const tableBody = document.getElementById('studentsTableBody');
    const countBadge = document.getElementById('studentCountBadge');
    const addBtn = document.getElementById('addStudentBtn');

    const form = document.getElementById('studentForm');
    const modalTitle = document.getElementById('studentModalTitle');
    const formError = document.getElementById('studentFormError');
    const hiddenId = document.getElementById('editRecordId');
    const inputStudentId = document.getElementById('stuStudentId');
    const inputFullName = document.getElementById('stuFullName');
    const inputEmail = document.getElementById('stuEmail');
    const inputPhone = document.getElementById('stuPhone');
    const inputDepartment = document.getElementById('stuDepartment');
    const inputSemester = document.getElementById('stuSemester');
    const inputGender = document.getElementById('stuGender');
    const inputPassword = document.getElementById('stuPassword');
    const inputImageFile = document.getElementById('stuImageFile');
    const imagePreview = document.getElementById('stuImagePreview');
    const clearImageBtn = document.getElementById('clearStuImageBtn');

    let currentStudents = [];
    let removeExistingImage = false;

    populateSelect(deptFilter, DEPARTMENTS, 'All Departments');
    populateSelect(semFilter, SEMESTERS, 'All Semesters');
    populateSelect(inputDepartment, DEPARTMENTS, 'Select Department');
    populateSelect(inputSemester, SEMESTERS, 'Select Semester');

    function updatePreviewImage(dataUrl) {
      if (dataUrl) {
        imagePreview.innerHTML = `<img src="${escapeHtml(dataUrl)}" alt="Preview" />`;
        clearImageBtn.classList.remove('hidden');
      } else {
        imagePreview.innerHTML = `<span class="text-muted" style="font-size:0.78rem;">No image</span>`;
        clearImageBtn.classList.add('hidden');
      }
    }

    inputImageFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('Please select a valid image file.', 'error');
        inputImageFile.value = '';
        return;
      }
      removeExistingImage = false;
      const reader = new FileReader();
      reader.onload = (evt) => updatePreviewImage(evt.target.result);
      reader.readAsDataURL(file);
    });

    clearImageBtn.addEventListener('click', () => {
      inputImageFile.value = '';
      removeExistingImage = true;
      updatePreviewImage('');
    });

    async function renderStudentsTable() {
      const params = new URLSearchParams();
      if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
      if (deptFilter.value) params.set('department', deptFilter.value);
      if (semFilter.value) params.set('semester', semFilter.value);

      try {
        currentStudents = await window.ApiClient.get(`/api/students?${params.toString()}`);
      } catch (err) {
        showToast(err.message || 'Failed to load students.', 'error');
        return;
      }

      countBadge.textContent = `${currentStudents.length} student${currentStudents.length === 1 ? '' : 's'}`;

      if (currentStudents.length === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="7">
              <div class="empty-state">
                <h4>No students found</h4>
                <p>Try adjusting your search/filters or add a new student.</p>
              </div>
            </td>
          </tr>
        `;
        return;
      }

      tableBody.innerHTML = currentStudents.map((stu) => `
        <tr>
          <td><span class="font-semibold">${escapeHtml(stu.studentId)}</span></td>
          <td>
            <div style="display:flex;align-items:center;gap:0.7rem;">
              ${renderAvatarHtml(stu.fullName, stu.profileImage)}
              <div>
                <div class="font-semibold">${escapeHtml(stu.fullName)}</div>
                <div class="text-muted" style="font-size:0.76rem;">${escapeHtml(stu.gender)}</div>
              </div>
            </div>
          </td>
          <td>${escapeHtml(stu.email)}</td>
          <td>${escapeHtml(stu.phone)}</td>
          <td>${escapeHtml(stu.department)}</td>
          <td><span class="badge badge-info">${escapeHtml(stu.semester)}</span></td>
          <td>
            <div style="display:flex;gap:0.4rem;">
              <button type="button" class="btn btn-outline btn-sm" data-edit-id="${stu.id}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-id="${stu.id}">Delete</button>
            </div>
          </td>
        </tr>
      `).join('');

      tableBody.querySelectorAll('[data-edit-id]').forEach((btn) => {
        btn.addEventListener('click', () => openEditStudent(Number(btn.getAttribute('data-edit-id'))));
      });

      tableBody.querySelectorAll('[data-delete-id]').forEach((btn) => {
        btn.addEventListener('click', () => confirmDeleteStudent(Number(btn.getAttribute('data-delete-id'))));
      });
    }

    function resetForm() {
      form.reset();
      hiddenId.value = '';
      removeExistingImage = false;
      formError.classList.add('hidden');
      updatePreviewImage('');
    }

    addBtn.addEventListener('click', () => {
      resetForm();
      modalTitle.textContent = 'Add New Student';
      inputPassword.placeholder = 'Default: student123';
      openModal('studentModal');
    });

    function openEditStudent(id) {
      const stu = currentStudents.find((s) => s.id === id);
      if (!stu) return;

      resetForm();
      modalTitle.textContent = 'Edit Student Details';
      hiddenId.value = String(stu.id);
      inputStudentId.value = stu.studentId;
      inputFullName.value = stu.fullName;
      inputEmail.value = stu.email;
      inputPhone.value = stu.phone;
      inputDepartment.value = stu.department;
      inputSemester.value = stu.semester;
      inputGender.value = stu.gender;
      inputPassword.placeholder = 'Leave blank to keep current password';
      updatePreviewImage(stu.profileImage || '');
      openModal('studentModal');
    }

    function confirmDeleteStudent(id) {
      const stu = currentStudents.find((s) => s.id === id);
      if (!stu) return;

      showConfirmModal({
        title: 'Delete Student',
        message: `Are you sure you want to remove ${stu.fullName} (${stu.studentId})? This will also remove their portal login and attendance records.`,
        confirmText: 'Delete Student',
        onConfirm: async () => {
          try {
            await window.ApiClient.del(`/api/students/${id}`);
            showToast(`Student "${stu.fullName}" deleted.`, 'success');
            await renderStudentsTable();
          } catch (err) {
            showToast(err.message || 'Failed to delete student.', 'error');
          }
        }
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      formError.classList.add('hidden');

      const recordId = hiddenId.value;
      const studentId = inputStudentId.value.trim().toUpperCase();
      const fullName = inputFullName.value.trim();
      const email = inputEmail.value.trim().toLowerCase();
      const phone = inputPhone.value.trim();
      const department = inputDepartment.value;
      const semester = inputSemester.value;
      const gender = inputGender.value;
      const password = inputPassword.value;

      if (!studentId || !fullName || !email || !phone || !department || !semester || !gender) {
        formError.textContent = 'Please fill in all required student fields.';
        formError.classList.remove('hidden');
        return;
      }

      const fd = new FormData();
      fd.append('studentId', studentId);
      fd.append('fullName', fullName);
      fd.append('email', email);
      fd.append('phone', phone);
      fd.append('department', department);
      fd.append('semester', semester);
      fd.append('gender', gender);
      if (password) fd.append('password', password);
      if (removeExistingImage) fd.append('removeImage', 'true');
      if (inputImageFile.files[0]) {
        fd.append('profileImageFile', inputImageFile.files[0]);
      }

      try {
        if (recordId) {
          await window.ApiClient.put(`/api/students/${recordId}`, fd);
          showToast(`Student "${fullName}" updated successfully.`, 'success');
        } else {
          await window.ApiClient.post('/api/students', fd);
          showToast(`Student "${fullName}" added successfully.`, 'success');
        }
        closeModal('studentModal');
        await renderStudentsTable();
      } catch (err) {
        formError.textContent = err.message || 'Failed to save student.';
        formError.classList.remove('hidden');
      }
    });

    document.querySelectorAll('[data-close-student-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal('studentModal'));
    });

    searchInput.addEventListener('input', renderStudentsTable);
    deptFilter.addEventListener('change', renderStudentsTable);
    semFilter.addEventListener('change', renderStudentsTable);

    await renderStudentsTable();
  });
})();
