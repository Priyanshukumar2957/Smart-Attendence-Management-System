/**
 * student-dashboard.js
 * Powers Student Dashboard, My Attendance (read-only), Subject-wise Attendance & Calendar via REST API
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await window.AuthService.requireAuth('STUDENT');
    if (!user) return;

    window.Utils.initShell(user);

    const { getLocalISODate } = window.StorageService;
    const { escapeHtml, formatDateDisplay, populateSelect, renderBarChartSVG, showToast } = window.Utils;

    let dashboardData;
    try {
      dashboardData = await window.ApiClient.get('/api/reports/student-dashboard');
    } catch (err) {
      showToast(err.message || 'Failed to load student attendance data.', 'error');
      return;
    }

    const { student: studentProfile, stats, subjectBreakdown, records: myRecords } = dashboardData;

    // 1. Student Dashboard Page
    if (document.getElementById('studentDashboardPage')) {
      const welcomeEl = document.getElementById('studentWelcomeTitle');
      if (welcomeEl) welcomeEl.textContent = `Welcome, ${studentProfile.fullName}`;

      const subInfoEl = document.getElementById('studentSubInfo');
      if (subInfoEl) {
        subInfoEl.textContent = `${studentProfile.studentId} • ${studentProfile.department} (${studentProfile.semester}) • ${formatDateDisplay(getLocalISODate())}`;
      }

      document.getElementById('stuStatTotal').textContent = stats.total;
      document.getElementById('stuStatPresent').textContent = stats.present;
      document.getElementById('stuStatAbsent').textContent = stats.absent;
      document.getElementById('stuStatPct').textContent = `${stats.pct}%`;

      const progressFill = document.getElementById('overallProgressFill');
      const progressText = document.getElementById('overallProgressText');
      if (progressFill && progressText) {
        progressFill.style.width = `${stats.pct}%`;
        progressFill.className = `progress-fill ${stats.total > 0 && stats.pct < 75 ? 'low' : 'good'}`;
        progressText.textContent = `${stats.pct}% (${stats.present} of ${stats.total} classes attended)`;
      }

      const warningBanner = document.getElementById('attendanceStatusBanner');
      if (warningBanner) {
        if (stats.total === 0) {
          warningBanner.className = 'alert-banner info';
          warningBanner.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            <div>
              <h4>No Attendance Records Yet</h4>
              <p>Your attendance records will appear here once your teachers start recording classes.</p>
            </div>
          `;
        } else if (stats.pct < 75) {
          const classesNeeded = Math.max(1, Math.ceil((0.75 * stats.total - stats.present) / 0.25));
          warningBanner.className = 'alert-banner warning';
          warningBanner.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <div>
              <h4>Low Attendance Warning (${stats.pct}% &mdash; Below 75%)</h4>
              <p>Your attendance is below the mandatory 75% threshold. Attend the next ${classesNeeded} consecutive class${classesNeeded === 1 ? '' : 'es'} to recover eligibility.</p>
            </div>
          `;
        } else {
          warningBanner.className = 'alert-banner success';
          warningBanner.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            <div>
              <h4>Good Attendance (${stats.pct}%)</h4>
              <p>Great job! You are above the 75% minimum attendance requirement.</p>
            </div>
          `;
        }
      }

      const subjectSummaryList = document.getElementById('stuSubjectSummaryList');
      if (subjectSummaryList) {
        if (subjectBreakdown.length === 0) {
          subjectSummaryList.innerHTML = `<div class="empty-state"><p>No subjects assigned yet.</p></div>`;
        } else {
          subjectSummaryList.innerHTML = subjectBreakdown.map((item) => {
            const isLow = item.total > 0 && item.pct < 75;
            return `
              <div style="margin-bottom:0.9rem;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;font-size:0.86rem;">
                  <span class="font-semibold">${escapeHtml(item.subjectCode)} &bull; ${escapeHtml(item.subjectName)}</span>
                  <span class="badge ${item.total === 0 ? 'badge-neutral' : isLow ? 'badge-danger' : 'badge-success'}">
                    ${item.total === 0 ? 'N/A' : `${item.pct}% (${item.present}/${item.total})`}
                  </span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill ${isLow ? 'low' : 'good'}" style="width:${item.pct}%;"></div>
                </div>
              </div>
            `;
          }).join('');
        }
      }

      const recentList = document.getElementById('stuRecentRecordsList');
      if (recentList) {
        const latest = myRecords.slice(0, 6);
        if (latest.length === 0) {
          recentList.innerHTML = `<div class="empty-state"><p>No recent attendance records found.</p></div>`;
        } else {
          recentList.innerHTML = latest.map((rec) => `
            <div class="activity-item">
              <div>
                <div class="activity-title">${escapeHtml(rec.subjectCode)} &bull; ${escapeHtml(rec.subjectName)}</div>
                <div class="activity-sub">${escapeHtml(formatDateDisplay(rec.date))}</div>
              </div>
              <span class="badge ${rec.status === 'Present' ? 'badge-success' : 'badge-danger'}">
                ${escapeHtml(rec.status)}
              </span>
            </div>
          `).join('');
        }
      }

      initAttendanceCalendar(myRecords);
    }

    // 2. My Attendance Page (Read-only History)
    if (document.getElementById('myAttendancePage')) {
      const searchEl = document.getElementById('myAttSearch');
      const subjectEl = document.getElementById('myAttSubject');
      const monthEl = document.getElementById('myAttMonth');
      const clearBtn = document.getElementById('clearMyAttFilters');
      const tbody = document.getElementById('myAttTableBody');
      const countBadge = document.getElementById('myAttCountBadge');

      populateSelect(
        subjectEl,
        subjectBreakdown.map((s) => ({ value: s.subjectId, label: `${s.subjectCode} — ${s.subjectName}` })),
        'All Subjects'
      );

      async function renderMyAttendanceTable() {
        const params = new URLSearchParams();
        if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
        if (subjectEl.value) params.set('subjectId', subjectEl.value);
        if (monthEl.value) params.set('month', monthEl.value);

        let filtered = [];
        try {
          filtered = await window.ApiClient.get(`/api/attendance?${params.toString()}`);
        } catch (err) {
          showToast(err.message || 'Failed to load attendance.', 'error');
          return;
        }

        const presentCount = filtered.filter((r) => r.status === 'Present').length;
        countBadge.textContent = `${filtered.length} record${filtered.length === 1 ? '' : 's'} (${presentCount} Present)`;

        if (filtered.length === 0) {
          tbody.innerHTML = `
            <tr>
              <td colspan="4">
                <div class="empty-state">
                  <h4>No attendance records found</h4>
                  <p>Try adjusting your search or filter selections.</p>
                </div>
              </td>
            </tr>
          `;
          return;
        }

        tbody.innerHTML = filtered.map((rec) => `
          <tr>
            <td>${escapeHtml(formatDateDisplay(rec.date))}</td>
            <td><span class="badge badge-neutral">${escapeHtml(rec.subjectCode)}</span></td>
            <td class="font-medium">${escapeHtml(rec.subjectName)}</td>
            <td>
              <span class="badge ${rec.status === 'Present' ? 'badge-success' : 'badge-danger'}">
                ${escapeHtml(rec.status)}
              </span>
            </td>
          </tr>
        `).join('');
      }

      clearBtn.addEventListener('click', () => {
        searchEl.value = '';
        subjectEl.value = '';
        monthEl.value = '';
        renderMyAttendanceTable();
      });

      [searchEl, subjectEl, monthEl].forEach((el) => {
        el.addEventListener('input', renderMyAttendanceTable);
        el.addEventListener('change', renderMyAttendanceTable);
      });

      await renderMyAttendanceTable();
    }

    // 3. Subject-wise Attendance Page
    if (document.getElementById('subjectAttendancePage')) {
      const tbody = document.getElementById('subjectWiseBody');

      if (subjectBreakdown.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><p>No subjects found for your semester.</p></div></td></tr>`;
      } else {
        tbody.innerHTML = subjectBreakdown.map((item) => {
          const isLow = item.total > 0 && item.pct < 75;
          return `
            <tr class="${isLow ? 'row-warning' : ''}">
              <td>
                <div class="font-semibold">${escapeHtml(item.subjectName)}</div>
                <div class="text-muted" style="font-size:0.75rem;">${escapeHtml(item.subjectCode)}</div>
              </td>
              <td>${item.total}</td>
              <td class="text-success font-semibold">${item.present}</td>
              <td class="text-danger font-semibold">${item.absent}</td>
              <td>
                <div style="display:flex;align-items:center;gap:0.6rem;min-width:160px;">
                  <div class="progress-track" style="flex:1;">
                    <div class="progress-fill ${isLow ? 'low' : 'good'}" style="width:${item.pct}%;"></div>
                  </div>
                  <span class="font-semibold" style="font-size:0.84rem;">${item.total === 0 ? 'N/A' : `${item.pct}%`}</span>
                </div>
              </td>
              <td>
                ${
                  item.total === 0
                    ? '<span class="badge badge-neutral">No Classes</span>'
                    : isLow
                      ? '<span class="badge badge-danger">Low (&lt;75%)</span>'
                      : '<span class="badge badge-success">Good</span>'
                }
              </td>
            </tr>
          `;
        }).join('');
      }

      const chartData = subjectBreakdown
        .filter((b) => b.total > 0)
        .map((b) => ({
          label: b.subjectCode,
          value: b.pct,
          meta: `${b.present}/${b.total}`
        }));

      renderBarChartSVG('stuSubjectChart', chartData, { thresholdLine: true });
    }
  });

  function initAttendanceCalendar(myRecords) {
    const grid = document.getElementById('calendarGrid');
    const monthTitle = document.getElementById('calendarMonthTitle');
    const prevBtn = document.getElementById('prevMonthBtn');
    const nextBtn = document.getElementById('nextMonthBtn');
    const dayDetailEl = document.getElementById('calendarDayDetail');

    if (!grid || !monthTitle) return;

    const todayStr = window.StorageService.getLocalISODate();
    let viewDate = new Date();
    viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);

    function renderCalendar() {
      const year = viewDate.getFullYear();
      const month = viewDate.getMonth();

      monthTitle.textContent = viewDate.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric'
      });

      const firstDayIndex = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      let html = weekdays.map((d) => `<div class="calendar-weekday">${d}</div>`).join('');

      for (let i = 0; i < firstDayIndex; i++) {
        html += `<div class="calendar-day empty"></div>`;
      }

      for (let day = 1; day <= daysInMonth; day++) {
        const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayRecords = myRecords.filter((r) => r.date === iso);

        let cls = 'no-record';
        if (dayRecords.length > 0) {
          const hasPresent = dayRecords.some((r) => r.status === 'Present');
          const hasAbsent = dayRecords.some((r) => r.status === 'Absent');
          if (hasPresent && hasAbsent) cls = 'mixed';
          else if (hasPresent) cls = 'present';
          else cls = 'absent';
        }

        const isToday = iso === todayStr ? 'today' : '';
        html += `<button type="button" class="calendar-day ${cls} ${isToday}" data-cal-date="${iso}" title="${iso}">${day}</button>`;
      }

      grid.innerHTML = html;

      grid.querySelectorAll('[data-cal-date]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const d = btn.getAttribute('data-cal-date');
          const recs = myRecords.filter((r) => r.date === d);
          if (!dayDetailEl) return;

          if (recs.length === 0) {
            dayDetailEl.innerHTML = `<span class="text-muted">${window.Utils.formatDateDisplay(d)}: No attendance recorded.</span>`;
          } else {
            const items = recs.map((r) => `
              <span class="badge ${r.status === 'Present' ? 'badge-success' : 'badge-danger'}">
                ${window.Utils.escapeHtml(r.subjectCode)}: ${r.status}
              </span>
            `).join(' ');
            dayDetailEl.innerHTML = `<strong>${window.Utils.formatDateDisplay(d)}:</strong> ${items}`;
          }
        });
      });
    }

    prevBtn.addEventListener('click', () => {
      viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
      renderCalendar();
    });

    nextBtn.addEventListener('click', () => {
      viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1);
      renderCalendar();
    });

    renderCalendar();
  }
})();
