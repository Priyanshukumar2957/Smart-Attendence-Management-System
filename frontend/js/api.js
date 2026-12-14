/**
 * api.js
 * Centralized REST API client for Express + MySQL backend
 */

(function (window) {
  'use strict';

  const TOKEN_KEY = 'sas_token';
  const USER_KEY = 'currentUser';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }

  function setSession(token, user) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  function getStoredUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async function request(endpoint, options) {
    const opts = options || {};
    const headers = { ...(opts.headers || {}) };
    const token = getToken();

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const isFormData = typeof FormData !== 'undefined' && opts.body instanceof FormData;
    if (!isFormData && opts.body && typeof opts.body === 'object') {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }

    const response = await fetch(endpoint, {
      ...opts,
      headers
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const msg = (data && data.error) || `Request failed (${response.status})`;
      const err = new Error(msg);
      err.status = response.status;
      if (response.status === 401 && !endpoint.includes('/api/auth/')) {
        clearSession();
        const inPages = window.location.pathname.includes('/pages/');
        window.location.href = inPages ? '../index.html' : 'index.html';
      }
      throw err;
    }

    return data;
  }

  window.ApiClient = {
    TOKEN_KEY,
    USER_KEY,
    getToken,
    setSession,
    clearSession,
    getStoredUser,
    get: (url) => request(url, { method: 'GET' }),
    post: (url, body) => request(url, { method: 'POST', body }),
    put: (url, body) => request(url, { method: 'PUT', body }),
    patch: (url, body) => request(url, { method: 'PATCH', body }),
    del: (url) => request(url, { method: 'DELETE' })
  };
})(window);
