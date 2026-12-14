/**
 * utils.js
 * Shared UI helpers: theme toggle, toasts, modals, live clock, charts, escaping
 */

(function (window) {
  'use strict';

  const THEME_KEY = 'sas_theme';

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getInitials(name) {
    if (!name) return '?';
    const parts = String(name).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function renderAvatarHtml(name, imageSrc, extraClass) {
    const cls = extraClass ? `avatar ${extraClass}` : 'avatar';
    if (imageSrc) {
      return `<div class="${cls}"><img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(name)}" /></div>`;
    }
    return `<div class="${cls}">${escapeHtml(getInitials(name))}</div>`;
  }

  function formatDateDisplay(isoDate) {
    if (!isoDate) return '-';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function startLiveClock(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    function tick() {
      const now = new Date();
      el.textContent = now.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
    tick();
    setInterval(tick, 30000);
  }

  /* Theme Management */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.innerHTML = theme === 'dark'
        ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`
        : `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
    });
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY) || 'light';
    applyTheme(saved);
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'light';
        applyTheme(current === 'dark' ? 'light' : 'dark');
      });
    });
  }

  /* Toast Notifications */
  function ensureToastContainer() {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type) {
    const kind = type || 'info';
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast toast-${kind}`;

    const icons = {
      success: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
      error: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
      warning: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
      info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };

    toast.innerHTML = `
      <span class="toast-icon">${icons[kind] || icons.info}</span>
      <div class="toast-content">${escapeHtml(message)}</div>
      <button type="button" class="toast-close" aria-label="Close">&times;</button>
    `;

    const closeBtn = toast.querySelector('.toast-close');
    const removeToast = () => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    };
    closeBtn.addEventListener('click', removeToast);
    container.appendChild(toast);

    setTimeout(removeToast, 3800);
  }

  /* Modal Helpers */
  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('active');
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('active');
  }

  function showConfirmModal(options) {
    let backdrop = document.getElementById('globalConfirmModal');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'globalConfirmModal';
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = `
        <div class="modal modal-sm">
          <div class="modal-header">
            <h3 class="modal-title" id="confirmModalTitle">Confirm Action</h3>
            <button type="button" class="modal-close" id="confirmModalClose">&times;</button>
          </div>
          <div class="modal-body">
            <p id="confirmModalMsg" class="text-secondary" style="font-size:0.9rem;"></p>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" id="confirmModalCancel">Cancel</button>
            <button type="button" class="btn btn-danger" id="confirmModalOk">Confirm</button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);
    }

    document.getElementById('confirmModalTitle').textContent = options.title || 'Confirm Action';
    document.getElementById('confirmModalMsg').textContent = options.message || 'Are you sure?';
    const okBtn = document.getElementById('confirmModalOk');
    okBtn.textContent = options.confirmText || 'Delete';
    okBtn.className = `btn ${options.confirmClass || 'btn-danger'}`;

    const cleanup = () => backdrop.classList.remove('active');
    const closeBtn = document.getElementById('confirmModalClose');
    const cancelBtn = document.getElementById('confirmModalCancel');

    const newOk = okBtn.cloneNode(true);
    okBtn.parentNode.replaceChild(newOk, okBtn);

    closeBtn.onclick = cleanup;
    cancelBtn.onclick = cleanup;
    newOk.onclick = () => {
      cleanup();
      if (typeof options.onConfirm === 'function') options.onConfirm();
    };

    backdrop.classList.add('active');
  }

  /* Populate Select Options */
  function populateSelect(selectEl, items, defaultLabel) {
    if (!selectEl) return;
    const current = selectEl.value;
    let html = defaultLabel ? `<option value="">${escapeHtml(defaultLabel)}</option>` : '';
    items.forEach((item) => {
      if (typeof item === 'string') {
        html += `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`;
      } else {
        html += `<option value="${escapeHtml(item.value)}">${escapeHtml(item.label)}</option>`;
      }
    });
    selectEl.innerHTML = html;
    if (current) selectEl.value = current;
  }

  /* Sidebar Mobile Drawer & Shell Setup */
  function initShell(user) {
    initTheme();
    startLiveClock('topbarClock');

    const menuBtn = document.getElementById('mobileMenuBtn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');

    if (menuBtn && sidebar && overlay) {
      menuBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        overlay.classList.toggle('active');
      });
      overlay.addEventListener('click', () => {
        sidebar.classList.remove('open');
        overlay.classList.remove('active');
      });
    }

    if (user) {
      const chipName = document.getElementById('topbarUserName');
      const chipRole = document.getElementById('topbarUserRole');
      const chipAvatar = document.getElementById('topbarUserAvatar');
      if (chipName) chipName.textContent = user.name;
      if (chipRole) chipRole.textContent = user.role === 'ADMIN' ? 'Administrator' : `Student • ${user.studentId || ''}`;
      if (chipAvatar) {
        chipAvatar.outerHTML = renderAvatarHtml(user.name, user.profileImage || '', '');
      }
    }

    document.querySelectorAll('[data-logout-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.AuthService) window.AuthService.logout();
      });
    });

    // Close modals when clicking backdrop
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.remove('active');
      });
    });
  }

  /**
   * Native JS + SVG Vertical Bar Chart (Zero external libraries)
   */
  function renderBarChartSVG(containerId, dataItems, options) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!dataItems || dataItems.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>No attendance data available yet for chart visualization.</p></div>`;
      return;
    }

    const opts = options || {};
    const width = 620;
    const height = 240;
    const padLeft = 42;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 42;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;
    const maxVal = opts.maxVal || 100;

    const barSlot = chartW / dataItems.length;
    const barW = Math.min(44, barSlot * 0.55);

    let gridLines = '';
    [0, 25, 50, 75, 100].forEach((pct) => {
      const y = padTop + chartH - (pct / maxVal) * chartH;
      gridLines += `
        <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="var(--border-color)" stroke-dasharray="3,3" />
        <text x="${padLeft - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--text-muted)">${pct}%</text>
      `;
    });

    // 75% threshold reference line if requested
    if (opts.thresholdLine) {
      const ty = padTop + chartH - (75 / maxVal) * chartH;
      gridLines += `<line x1="${padLeft}" y1="${ty}" x2="${width - padRight}" y2="${ty}" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="5,4" />`;
    }

    let bars = '';
    dataItems.forEach((item, index) => {
      const val = Math.max(0, Math.min(maxVal, item.value));
      const bHeight = (val / maxVal) * chartH;
      const x = padLeft + index * barSlot + (barSlot - barW) / 2;
      const y = padTop + chartH - bHeight;
      const color = val >= 75 ? '#2563eb' : '#ef4444';
      const label = item.label.length > 10 ? item.label.slice(0, 9) + '…' : item.label;

      bars += `
        <g>
          <rect x="${x}" y="${y}" width="${barW}" height="${Math.max(2, bHeight)}" rx="5" fill="${opts.uniformColor || color}">
            <title>${escapeHtml(item.label)}: ${val}% (${item.meta || ''})</title>
          </rect>
          <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--text-primary)">${val}%</text>
          <text x="${x + barW / 2}" y="${height - 16}" text-anchor="middle" font-size="11" fill="var(--text-secondary)">${escapeHtml(label)}</text>
        </g>
      `;
    });

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Attendance Analytics Bar Chart">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  window.Utils = {
    escapeHtml,
    getInitials,
    renderAvatarHtml,
    formatDateDisplay,
    startLiveClock,
    initTheme,
    showToast,
    openModal,
    closeModal,
    showConfirmModal,
    populateSelect,
    initShell,
    renderBarChartSVG
  };
})(window);
