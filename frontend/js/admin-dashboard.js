/**
 * admin-dashboard.js
 * Powers Admin Dashboard statistics, charts, and recent activity via REST API
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await window.AuthService.requireAuth('ADMIN');
    if (!user) return;

    window.Utils.initShell(user);

    const { escapeHtml, formatDateDisplay, renderBarChartSVG, showToast } = window.Utils;

    const welcomeEl = document.getElementById('adminWelcomeTitle');
    if (welcomeEl) welcomeEl.textContent = `Welcome back, ${user.name}`;

    async function loadDashboard(chartMode) {
      try {
        const data = await window.ApiClient.get(
          `/api/reports/admin-dashboard?chartMode=${encodeURIComponent(chartMode || 'currentMonth')}`
        );

        const { stats, chartSeries, recentSessions } = data;
        document.getElementById('statTotalStudents').textContent = stats.totalStudents;
        document.getElementById('statTotalSubjects').textContent = stats.totalSubjects;
        document.getElementById('statPresentToday').textContent = stats.presentToday;
        document.getElementById('statAbsentToday').textContent = stats.absentToday;
        document.getElementById('statOverallPct').textContent = `${stats.overallPct}%`;

        const todayMeta = document.getElementById('statTodayMeta');
        if (todayMeta) {
          todayMeta.textContent = stats.totalToday > 0
            ? `Across ${stats.totalToday} marks today`
            : 'No attendance marked today yet';
        }

        renderBarChartSVG('monthlyChartContainer', chartSeries, { thresholdLine: true });

        const activityList = document.getElementById('recentActivityList');
        if (activityList) {
          if (!recentSessions || recentSessions.length === 0) {
            activityList.innerHTML = `<div class="empty-state"><p>No attendance sessions recorded yet.</p></div>`;
          } else {
            activityList.innerHTML = recentSessions.map((sess) => {
              const subTitle = `${sess.subjectCode} • ${sess.subjectName}`;
              const total = sess.present + sess.absent;
              const pct = total > 0 ? Math.round((sess.present / total) * 100) : 0;
              return `
                <div class="activity-item">
                  <div>
                    <div class="activity-title">${escapeHtml(subTitle)}</div>
                    <div class="activity-sub">${escapeHtml(formatDateDisplay(sess.date))} &bull; ${sess.present} Present, ${sess.absent} Absent</div>
                  </div>
                  <span class="badge ${pct >= 75 ? 'badge-success' : 'badge-warning'}">${pct}%</span>
                </div>
              `;
            }).join('');
          }
        }
      } catch (err) {
        showToast(err.message || 'Failed to load dashboard data.', 'error');
      }
    }

    await loadDashboard('currentMonth');

    const chartModeSelect = document.getElementById('chartModeSelect');
    if (chartModeSelect) {
      chartModeSelect.addEventListener('change', (e) => {
        loadDashboard(e.target.value);
      });
    }
  });
})();
