/**
 * reports.js
 * Daily & Monthly Attendance Summaries, Student & Subject Percentages, CSV Export & Print
 */

(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await window.AuthService.requireAuth('ADMIN');
    if (!user) return;

    window.Utils.initShell(user);

    const { DEPARTMENTS, SEMESTERS, getLocalISODate } = window.StorageService;
    const { escapeHtml, formatDateDisplay, populateSelect, renderBarChartSVG, showToast } = window.Utils;

    const dailyDateInput = document.getElementById('reportDailyDate');
    const monthInput = document.getElementById('reportMonth');
    const deptFilter = document.getElementById('reportDeptFilter');
    const semFilter = document.getElementById('reportSemFilter');
    const printBtn = document.getElementById('printReportBtn');
    const exportCsvBtn = document.getElementById('exportCsvBtn');

    populateSelect(deptFilter, DEPARTMENTS, 'All Departments');
    populateSelect(semFilter, SEMESTERS, 'All Semesters');

    const today = getLocalISODate();
    dailyDateInput.value = today;
    monthInput.value = today.slice(0, 7);

    async function renderReports() {
      const params = new URLSearchParams();
      if (dailyDateInput.value) params.set('date', dailyDateInput.value);
      if (monthInput.value) params.set('month', monthInput.value);
      if (deptFilter.value) params.set('department', deptFilter.value);
      if (semFilter.value) params.set('semester', semFilter.value);

      let data;
      try {
        data = await window.ApiClient.get(`/api/reports/summary?${params.toString()}`);
      } catch (err) {
        showToast(err.message || 'Failed to load reports.', 'error');
        return;
      }

      document.getElementById('dailyDateLabel').textContent = dailyDateInput.value ? formatDateDisplay(dailyDateInput.value) : 'Select a date';
      document.getElementById('dailyTotalVal').textContent = data.daily.total;
      document.getElementById('dailyPresentVal').textContent = data.daily.present;
      document.getElementById('dailyAbsentVal').textContent = data.daily.absent;
      document.getElementById('dailyPctVal').textContent = `${data.daily.pct}%`;

      document.getElementById('monthlyLabel').textContent = monthInput.value || 'Select a month';
      document.getElementById('monthlyTotalVal').textContent = data.monthly.total;
      document.getElementById('monthlyPresentVal').textContent = data.monthly.present;
      document.getElementById('monthlyAbsentVal').textContent = data.monthly.absent;
      document.getElementById('monthlyPctVal').textContent = `${data.monthly.pct}%`;

      const studentTbody = document.getElementById('studentReportBody');
      let below75Count = 0;

      if (data.students.length === 0) {
        studentTbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><p>No students match the selected filters.</p></div></td></tr>`;
      } else {
        studentTbody.innerHTML = data.students.map((stu) => {
          const isLow = stu.total > 0 && stu.pct < 75;
          if (isLow) below75Count += 1;

          return `
            <tr class="${isLow ? 'row-warning' : ''}">
              <td><span class="font-semibold">${escapeHtml(stu.studentId)}</span></td>
              <td class="font-medium">${escapeHtml(stu.fullName)}</td>
              <td>${escapeHtml(stu.department)} (${escapeHtml(stu.semester)})</td>
              <td>${stu.total}</td>
              <td class="text-success font-semibold">${stu.present}</td>
              <td class="text-danger font-semibold">${stu.absent}</td>
              <td>
                <div style="display:flex;align-items:center;gap:0.6rem;min-width:160px;">
                  <div class="progress-track" style="flex:1;">
                    <div class="progress-fill ${isLow ? 'low' : 'good'}" style="width:${stu.pct}%;"></div>
                  </div>
                  <span class="badge ${isLow ? 'badge-danger' : stu.total === 0 ? 'badge-neutral' : 'badge-success'}">
                    ${stu.total === 0 ? 'N/A' : `${stu.pct}%`}
                  </span>
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }

      document.getElementById('belowThresholdBadge').textContent = `${below75Count} Below 75%`;

      const subjectTbody = document.getElementById('subjectReportBody');
      const chartData = [];

      if (data.subjects.length === 0) {
        subjectTbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><p>No subjects match the selected filters.</p></div></td></tr>`;
      } else {
        subjectTbody.innerHTML = data.subjects.map((sub) => {
          if (sub.total > 0) {
            chartData.push({
              label: sub.subjectCode,
              value: sub.pct,
              meta: `${sub.present}/${sub.total}`
            });
          }

          return `
            <tr>
              <td><span class="badge badge-neutral">${escapeHtml(sub.subjectCode)}</span></td>
              <td class="font-medium">${escapeHtml(sub.subjectName)}</td>
              <td>${escapeHtml(sub.department)} (${escapeHtml(sub.semester)})</td>
              <td>${sub.total}</td>
              <td>${sub.present} / ${sub.absent}</td>
              <td>
                <div style="display:flex;align-items:center;gap:0.6rem;min-width:140px;">
                  <div class="progress-track" style="flex:1;">
                    <div class="progress-fill ${sub.pct < 75 && sub.total > 0 ? 'low' : 'good'}" style="width:${sub.pct}%;"></div>
                  </div>
                  <span class="font-semibold" style="font-size:0.82rem;">${sub.total === 0 ? 'N/A' : `${sub.pct}%`}</span>
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }

      renderBarChartSVG('subjectAnalyticsChart', chartData, { thresholdLine: true });

      const printMeta = document.getElementById('printGeneratedMeta');
      if (printMeta) {
        printMeta.textContent = `Generated on ${new Date().toLocaleString()} by ${user.name}`;
      }
    }

    printBtn.addEventListener('click', () => window.print());

    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', async () => {
        try {
          const params = new URLSearchParams();
          if (deptFilter.value) params.set('department', deptFilter.value);
          if (semFilter.value) params.set('semester', semFilter.value);
          params.set('token', window.ApiClient.getToken());
          window.location.href = `/api/reports/export/csv?${params.toString()}`;
        } catch (err) {
          showToast(err.message || 'Failed to export CSV.', 'error');
        }
      });
    }

    [dailyDateInput, monthInput, deptFilter, semFilter].forEach((el) => {
      el.addEventListener('change', renderReports);
    });

    await renderReports();
  });
})();
