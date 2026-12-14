/**
 * auth.js
 * Role-Based Authentication & Route Protection backed by Express JWT APIs
 */

(function (window) {
  'use strict';

  function getCurrentUser() {
    return window.ApiClient.getStoredUser();
  }

  function setCurrentUser(user) {
    window.ApiClient.setSession(null, user);
    return user;
  }

  async function loginAdmin(email, password) {
    try {
      const data = await window.ApiClient.post('/api/auth/admin/login', { email, password });
      window.ApiClient.setSession(data.token, data.user);
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, message: err.message || 'Invalid admin email or password.' };
    }
  }

  async function loginStudent(identifier, password) {
    try {
      const data = await window.ApiClient.post('/api/auth/student/login', { identifier, password });
      window.ApiClient.setSession(data.token, data.user);
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, message: err.message || 'Invalid Student ID/Email or password.' };
    }
  }

  function logout() {
    window.ApiClient.clearSession();
    const inPagesDir = window.location.pathname.includes('/pages/') || window.location.pathname.includes('\\pages\\');
    window.location.href = inPagesDir ? '../index.html' : 'index.html';
  }

  function redirectToDashboard(role) {
    const inPagesDir = window.location.pathname.includes('/pages/') || window.location.pathname.includes('\\pages\\');
    const prefix = inPagesDir ? '' : 'pages/';
    window.location.href = role === 'ADMIN'
      ? `${prefix}admin-dashboard.html`
      : `${prefix}student-dashboard.html`;
  }

  async function requireAuth(allowedRoles) {
    const token = window.ApiClient.getToken();
    const cachedUser = getCurrentUser();
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

    if (!token || !cachedUser) {
      window.ApiClient.clearSession();
      if (roles.includes('ADMIN') && !roles.includes('STUDENT')) {
        window.location.href = 'admin-login.html';
      } else {
        window.location.href = 'student-login.html';
      }
      return null;
    }

    if (!roles.includes(cachedUser.role)) {
      redirectToDashboard(cachedUser.role);
      return null;
    }

    try {
      const res = await window.ApiClient.get('/api/auth/me');
      const freshUser = res.user;
      if (!roles.includes(freshUser.role)) {
        redirectToDashboard(freshUser.role);
        return null;
      }
      setCurrentUser(freshUser);
      return freshUser;
    } catch {
      window.ApiClient.clearSession();
      if (roles.includes('ADMIN') && !roles.includes('STUDENT')) {
        window.location.href = 'admin-login.html';
      } else {
        window.location.href = 'student-login.html';
      }
      return null;
    }
  }

  function redirectIfAuthenticated() {
    const token = window.ApiClient.getToken();
    const user = getCurrentUser();
    if (token && user && (user.role === 'ADMIN' || user.role === 'STUDENT')) {
      redirectToDashboard(user.role);
    }
  }

  function setupPasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-toggle-password');
        const input = document.getElementById(targetId);
        if (!input) return;
        const isPass = input.type === 'password';
        input.type = isPass ? 'text' : 'password';
        btn.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
        btn.innerHTML = isPass
          ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
          : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
      });
    });
  }

  function initAdminLoginPage() {
    redirectIfAuthenticated();
    window.Utils.initTheme();
    setupPasswordToggles();

    const form = document.getElementById('adminLoginForm');
    const errorBox = document.getElementById('loginError');

    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorBox.classList.add('hidden');
        const email = document.getElementById('adminEmail').value.trim();
        const password = document.getElementById('adminPassword').value;

        if (!email || !password) {
          errorBox.textContent = 'Please enter both email address and password.';
          errorBox.classList.remove('hidden');
          return;
        }

        const submitBtn = form.querySelector('[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        const res = await loginAdmin(email, password);
        if (submitBtn) submitBtn.disabled = false;

        if (!res.ok) {
          errorBox.textContent = res.message;
          errorBox.classList.remove('hidden');
          return;
        }

        window.location.href = 'admin-dashboard.html';
      });
    }
  }

  function initStudentLoginPage() {
    redirectIfAuthenticated();
    window.Utils.initTheme();
    setupPasswordToggles();

    const form = document.getElementById('studentLoginForm');
    const errorBox = document.getElementById('loginError');

    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorBox.classList.add('hidden');
        const identifier = document.getElementById('studentIdentifier').value.trim();
        const password = document.getElementById('studentPassword').value;

        if (!identifier || !password) {
          errorBox.textContent = 'Please enter your Student ID / Email and password.';
          errorBox.classList.remove('hidden');
          return;
        }

        const submitBtn = form.querySelector('[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        const res = await loginStudent(identifier, password);
        if (submitBtn) submitBtn.disabled = false;

        if (!res.ok) {
          errorBox.textContent = res.message;
          errorBox.classList.remove('hidden');
          return;
        }

        window.location.href = 'student-dashboard.html';
      });
    }
  }

  window.AuthService = {
    getCurrentUser,
    setCurrentUser,
    loginAdmin,
    loginStudent,
    logout,
    requireAuth,
    redirectIfAuthenticated,
    setupPasswordToggles,
    initAdminLoginPage,
    initStudentLoginPage
  };
})(window);
