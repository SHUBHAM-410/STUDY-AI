// frontend/js/topics.js — Feature 1: Important Topic Predictor

async function runTopicPrediction() {
  const subjectId = requireSubject();
  if (!subjectId) return;

  showLoading('AI is analyzing syllabus and previous papers...');

  try {
    // ⚠️ API CALL — POST /api/ai/topics
    const data = await API.predictTopics({ subjectId });
    const { topics, summary } = data.data;

    // Cache topic names for datalist suggestions
    localStorage.setItem(`topics_${subjectId}`, JSON.stringify(topics));
    updateTopicSuggestions();

    renderTopics(topics, summary, data.cached);
  } catch (err) {
    showToast(err.message, 'error');
    document.getElementById('topics-content').innerHTML =
      `<div class="empty-state card"><i class="ti ti-alert-circle"></i><p>${err.message}</p></div>`;
  } finally {
    hideLoading();
  }
}

function renderTopics(topics, summary, cached) {
  const html = `
    <div class="card" style="margin-bottom:1rem;background:var(--accent-light);border-color:#c5c0f0;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div>
          <div style="font-size:14px;font-weight:700;color:var(--accent);"><i class="ti ti-upload"></i> Upload Documents First</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">AI needs syllabus + previous papers to predict topics accurately</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="showPage('upload')">
          <i class="ti ti-upload"></i> Upload PDFs
        </button>
      </div>
    </div>
    ${cached ? `<div class="badge badge-green" style="margin-bottom:1rem;display:inline-flex;align-items:center;gap:5px;"><i class="ti ti-clock" style="font-size:13px"></i> Cached result (refreshes every 24h)</div>` : ''}

    <div class="card" style="margin-bottom:1rem;">
      <div class="card-header"><h3>AI Summary</h3></div>
      <p style="font-size:14px;color:var(--text-secondary);line-height:1.7">${summary || 'Analysis complete.'}</p>
    </div>

    <div class="card" style="margin-bottom:1rem;">
      <div class="card-header"><h3>Topic Priority Overview</h3></div>
      <div style="display:flex;flex-wrap:wrap;gap:4px;padding-bottom:8px;">
        ${topics.map(t => `
          <span class="topic-chip ${levelClass(t.level)}" title="${t.reason || ''}">
            ${t.name} <strong>${t.probability}%</strong>
          </span>`).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3>Detailed Probability Breakdown</h3>
        <span class="text-muted text-sm">${topics.length} topics analyzed</span>
      </div>
      ${topics.map(t => `
        <div class="prob-row">
          <span class="prob-name">${t.name}</span>
          <div class="prob-track">
            <div class="prob-fill" data-width="${t.probability}" style="width:0%;background:${probColor(t.probability)}"></div>
          </div>
          <span class="prob-pct">${t.probability}%</span>
          <span class="prob-tag" style="${levelTagStyle(t.level)}">${levelLabel(t.level)}</span>
        </div>
        ${t.reason ? `<div style="font-size:11px;color:var(--text-secondary);padding:0 0 6px 174px;">${t.reason}</div>` : ''}
      `).join('')}
    </div>

    <div class="card" style="margin-top:1rem;">
      <div class="card-header"><h3>Quick Actions</h3></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-outline" onclick="showPage('notes');document.getElementById('notes-topic-input').value=''">
          <i class="ti ti-notebook"></i> Generate Notes for Top Topics
        </button>
        <button class="btn btn-outline" onclick="showPage('quiz');document.getElementById('quiz-topic-input').value=topics[0]?.name||''">
          <i class="ti ti-help-circle"></i> Quiz on Top Topic
        </button>
        <button class="btn btn-outline" onclick="showPage('plan')">
          <i class="ti ti-calendar"></i> Generate Study Plan
        </button>
      </div>
    </div>
  `;
  document.getElementById('topics-content').innerHTML = html;
  animateBars();
}