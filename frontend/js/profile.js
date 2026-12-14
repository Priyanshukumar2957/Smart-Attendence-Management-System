/**
 * profile.js
 * Role-aware Profile Page backed by Express + MySQL API
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await window.AuthService.requireAuth(['ADMIN', 'STUDENT']);
    if (!user) return;

    const { renderAvatarHtml, showToast } = window.Utils;

    const sidebarNav = document.getElementById('profileSidebarNav');
    const roleBadge = document.getElementById('profileSidebarRoleBadge');
    const brandHome = document.getElementById('profileBrandLink');

    if (user.role === 'ADMIN') {
      roleBadge.textContent = 'Admin';
      brandHome.href = 'admin-dashboard.html';
      sidebarNav.innerHTML = `
        <div class="nav-section-label">Overview</div>
        <a href="admin-dashboard.html" class="sidebar-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>
          Dashboard
        </a>
        <div class="nav-section-label">Management</div>
        <a href="students.html" class="sidebar-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          Students
        </a>
        <a href="subjects.html" class="sidebar-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          Subjects
        </a>
        <div class="nav-section-label">Attendance</div>
        <a href="mark-attendance.html" class="sidebar-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
          Mark Attendance
        </a>
        <a href="attendance-history.html" class="sidebar-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          Attendance History
        </a>
        <a href="reports.html" class="sidebar-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
          Reports &amp; Analytics
        </a>
        <div class="nav-section-label">Account</div>
        <a href="profile.html" class="sidebar-link active">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          Admin Profile
        </a>
      `;
    } else {
      roleBadge.textContent = 'Student';
      brandHome.href = 'student-dashboard.html';
      sidebarNav.innerHTML = `
        <div class="nav-section-label">Student Portal</div>
        <a href="student-dashboard.html" class="sidebar-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>
          Dashboard
        </a>
        <a href="my-attendance.html" class="sidebar-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          My Attendance
        </a>
        <a href="subject-attendance.html" class="sidebar-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          Subject-wise Attendance
        </a>
        <div class="nav-section-label">Account</div>
        <a href="profile.html" class="sidebar-link active">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          My Profile
        </a>
      `;
    }

    window.Utils.initShell(user);

    const summaryAvatarWrap = document.getElementById('profileAvatarWrap');
    const summaryName = document.getElementById('profileDisplayName');
    const summarySub = document.getElementById('profileDisplaySub');
    const summaryRoleBadge = document.getElementById('profileDisplayRole');

    const profileForm = document.getElementById('profileDetailsForm');
    const inputName = document.getElementById('profName');
    const inputEmail = document.getElementById('profEmail');

    const studentFieldsGroup = document.getElementById('studentOnlyProfileFields');
    const inputStudentId = document.getElementById('profStudentId');
    const inputPhone = document.getElementById('profPhone');
    const inputDepartment = document.getElementById('profDepartment');
    const inputSemester = document.getElementById('profSemester');
    const photoUploadRow = document.getElementById('studentPhotoUploadRow');
    const photoFileInput = document.getElementById('profPhotoInput');
    const removePhotoBtn = document.getElementById('profRemovePhotoBtn');

    let currentPhoto = '';
    let removePhotoFlag = false;

    function refreshSummaryHeader(name, email, photo) {
      summaryAvatarWrap.innerHTML = renderAvatarHtml(name, photo, 'avatar-lg');
      summaryName.textContent = name;
      summarySub.textContent = email;
      summaryRoleBadge.textContent = user.role === 'ADMIN'
        ? 'Administrator'
        : `${user.studentId} • ${inputDepartment.value || user.department}`;
    }

    try {
      const profile = await window.ApiClient.get('/api/profile');
      if (user.role === 'ADMIN') {
        studentFieldsGroup.classList.add('hidden');
        photoUploadRow.classList.add('hidden');
        inputName.value = profile.name;
        inputEmail.value = profile.email;
        refreshSummaryHeader(profile.name, profile.email, '');
      } else {
        studentFieldsGroup.classList.remove('hidden');
        photoUploadRow.classList.remove('hidden');
        inputStudentId.value = profile.studentId;
        inputName.value = profile.name;
        inputEmail.value = profile.email;
        inputPhone.value = profile.phone;
        inputDepartment.value = profile.department;
        inputSemester.value = profile.semester;
        currentPhoto = profile.profileImage || '';
        if (currentPhoto) removePhotoBtn.classList.remove('hidden');
        refreshSummaryHeader(profile.name, profile.email, currentPhoto);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load profile.', 'error');
    }

    if (photoFileInput) {
      photoFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          showToast('Please select a valid image file.', 'error');
          photoFileInput.value = '';
          return;
        }
        removePhotoFlag = false;
        const reader = new FileReader();
        reader.onload = (evt) => {
          removePhotoBtn.classList.remove('hidden');
          refreshSummaryHeader(inputName.value.trim() || user.name, inputEmail.value.trim(), evt.target.result);
        };
        reader.readAsDataURL(file);
      });
    }

    if (removePhotoBtn) {
      removePhotoBtn.addEventListener('click', () => {
        currentPhoto = '';
        photoFileInput.value = '';
        removePhotoFlag = true;
        removePhotoBtn.classList.add('hidden');
        refreshSummaryHeader(inputName.value.trim() || user.name, inputEmail.value.trim(), '');
      });
    }

    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = inputName.value.trim();
      const email = inputEmail.value.trim().toLowerCase();

      if (!name || !email) {
        showToast('Name and email are required.', 'error');
        return;
      }

      try {
        let res;
        if (user.role === 'ADMIN') {
          res = await window.ApiClient.put('/api/profile', { name, email });
        } else {
          const fd = new FormData();
          fd.append('name', name);
          fd.append('email', email);
          fd.append('phone', inputPhone.value.trim());
          if (removePhotoFlag) fd.append('removeImage', 'true');
          if (photoFileInput.files[0]) {
            fd.append('profileImageFile', photoFileInput.files[0]);
          }
          res = await window.ApiClient.put('/api/profile', fd);
        }

        const updatedUser = res.user;
        window.AuthService.setCurrentUser(updatedUser);
        currentPhoto = updatedUser.profileImage || '';
        removePhotoFlag = false;

        const topbarName = document.getElementById('topbarUserName');
        if (topbarName) topbarName.textContent = updatedUser.name;

        refreshSummaryHeader(updatedUser.name, updatedUser.email, currentPhoto);
        showToast('Profile details updated successfully.', 'success');
      } catch (err) {
        showToast(err.message || 'Failed to update profile.', 'error');
      }
    });

    const passwordForm = document.getElementById('changePasswordForm');
    passwordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = document.getElementById('currPassword').value;
      const newPassword = document.getElementById('newPassword').value;
      const confirmPass = document.getElementById('confirmPassword').value;

      if (newPassword.length < 6) {
        showToast('New password must be at least 6 characters long.', 'error');
        return;
      }

      if (newPassword !== confirmPass) {
        showToast('New password and confirmation do not match.', 'error');
        return;
      }

      try {
        await window.ApiClient.put('/api/profile/password', { currentPassword, newPassword });
        passwordForm.reset();
        showToast('Password updated successfully.', 'success');
      } catch (err) {
        showToast(err.message || 'Failed to update password.', 'error');
      }
    });
  });
})();
