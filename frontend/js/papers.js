// frontend/js/papers.js — Feature 4: Previous Paper Analysis

async function runPaperAnalysis() {
  const subjectId = requireSubject();
  if (!subjectId) return;

  showLoading('AI is analyzing previous year papers...');

  try {
    // ⚠️ API CALL — POST /api/ai/analyze-papers
    const data = await API.analyzePapers({ subjectId });
    renderPaperAnalysis(data.data);
  } catch (err) {
    showToast(err.message, 'error');
    document.getElementById('papers-content').innerHTML =
      `<div class="empty-state card"><i class="ti ti-alert-circle"></i><p>${err.message}</p></div>`;
  } finally {
    hideLoading();
  }
}

function renderPaperAnalysis(d) {
  const uploadBanner = `
    <div class="card" style="margin-bottom:1rem;background:var(--accent-light);border-color:#c5c0f0;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div>
          <div style="font-size:14px;font-weight:700;color:var(--accent);"><i class="ti ti-upload"></i> Add More Papers</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">Upload additional previous year papers for better analysis</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="showPage('upload')">
          <i class="ti ti-upload"></i> Upload Papers
        </button>
      </div>
    </div>`;
  const topics = d.topic_frequency || [];
  const units  = d.unit_distribution || [];
  const marks  = d.mark_distribution || {};
  const repeated = d.repeated_questions || [];

  const maxCount = Math.max(...topics.map(t => t.count), 1);

  const html = `
    <div class="card" style="margin-bottom:1rem;">
      <div class="card-header">
        <h3>Topic Frequency</h3>
        <span class="text-muted text-sm">${topics.length} topics found across papers</span>
      </div>
      ${topics.map((t, i) => {
        const pct = Math.round((t.count / maxCount) * 100);
        return `
          <div class="chart-bar">
            <span class="chart-bar-label">${t.name}</span>
            <div class="chart-bar-track">
              <div class="chart-bar-fill" data-width="${pct}" style="width:0%;background:${barColor(i)}">
                ${t.count}×
              </div>
            </div>
            <span class="chart-bar-count">${t.count} times</span>
          </div>`;
      }).join('')}
    </div>

    <div class="grid-2">
      ${units.length ? `
      <div class="card">
        <div class="card-header"><h3>Unit-wise Distribution</h3></div>
        ${units.map((u, i) => `
          <div class="chart-bar">
            <span class="chart-bar-label" style="font-size:12px">${u.unit}</span>
            <div class="chart-bar-track">
              <div class="chart-bar-fill" data-width="${u.percentage}" style="width:0%;background:${barColor(i)}">
                ${u.percentage}%
              </div>
            </div>
          </div>`).join('')}
      </div>` : ''}

      <div class="card">
        <div class="card-header"><h3>Mark Distribution</h3></div>
        ${Object.entries(marks).map(([k, v], i) => `
          <div class="chart-bar">
            <span class="chart-bar-label">${k.replace('mark','')}-Mark Questions</span>
            <div class="chart-bar-track">
              <div class="chart-bar-fill" data-width="${v}" style="width:0%;background:${barColor(i+2)}">
                ${v}%
              </div>
            </div>
            <span class="chart-bar-count">${v}%</span>
          </div>`).join('')}
      </div>
    </div>

    ${repeated.length ? `
    <div class="card" style="margin-top:1rem;">
      <div class="card-header">
        <h3>Repeated Questions <span class="badge badge-amber">High Priority</span></h3>
      </div>
      ${repeated.map((q, i) => `
        <div style="display:flex;align-items:flex-start;gap:10px;padding:8px 0;border-bottom:1.5px solid var(--border);">
          <span style="font-family:var(--mono);font-size:12px;color:var(--primary-dark);background:var(--primary-light);padding:2px 7px;border-radius:4px;flex-shrink:0">#${i+1}</span>
          <span style="font-size:14px">${q}</span>
        </div>`).join('')}
    </div>` : ''}

    ${d.trend ? `
    <div class="card" style="margin-top:1rem;background:var(--accent-light);border-color:#c5c0f0;">
      <div class="card-header"><h3 style="color:var(--accent)"><i class="ti ti-trending-up"></i> Trend Analysis</h3></div>
      <p style="font-size:14px;color:var(--text);line-height:1.7">${d.trend}</p>
    </div>` : ''}
  `;

  document.getElementById('papers-content').innerHTML = uploadBanner + html;
  animateBars();
}