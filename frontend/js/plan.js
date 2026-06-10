// frontend/js/plan.js — Feature 5: Personalized Study Plan

async function generateStudyPlan() {
  const subjectId = requireSubject();
  if (!subjectId) return;

  const examDays = parseInt(document.getElementById('plan-days').value);
  const prepLevel = parseInt(document.getElementById('plan-prep').value);

  if (!examDays || examDays < 1) { showToast('Enter valid number of days', 'warning'); return; }

  showLoading(`Creating your ${examDays}-day study plan...`);

  try {
    // ⚠️ API CALL — POST /api/ai/study-plan
    const data = await API.generateStudyPlan({ subjectId, examDays, prepLevel });
    renderStudyPlan(data.data, examDays);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}

function renderStudyPlan(data, totalDays) {
  const days = data.days || [];
  const tips = data.tips || [];
  const focus = data.focus_areas || [];

  const planOut = document.getElementById('plan-output');

  const daysHTML = `
    <div class="plan-grid" style="margin-bottom:1rem">
      ${days.map(d => `
        <div class="day-card">
          <div class="day-card-title">
            <i class="ti ti-calendar"></i> Day ${d.day}
          </div>
          ${d.title ? `<div class="day-card-subtitle">${d.title.replace(/^Day \d+\s*[—-]\s*/,'')}</div>` : ''}
          ${(d.topics || []).map(t => `<div class="day-topic">${t}</div>`).join('')}
          ${d.hours ? `<div class="day-hours"><i class="ti ti-clock"></i> ~${d.hours}h</div>` : ''}
          ${d.tasks?.length ? `
            <div style="margin-top:8px;font-size:12px;color:var(--text-secondary);">
              ${d.tasks.map(t => `<div>• ${t}</div>`).join('')}
            </div>` : ''}
        </div>`).join('')}
    </div>

    ${focus.length ? `
    <div class="card" style="margin-bottom:1rem;background:#fff8e1;border-color:#f0c040;">
      <div class="card-header"><h3 style="color:var(--amber)"><i class="ti ti-star"></i> Must-Not-Skip Topics</h3></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        ${focus.map(f => `<span class="badge badge-amber">${f}</span>`).join('')}
      </div>
    </div>` : ''}

    ${tips.length ? `
    <div class="plan-tips">
      <h4><i class="ti ti-bulb"></i> Study Tips</h4>
      <ul style="padding-left:1.2rem;">
        ${tips.map(t => `<li>${t}</li>`).join('')}
      </ul>
    </div>` : ''}

    <div style="margin-top:1rem;display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-outline" onclick="generateStudyPlan()">
        <i class="ti ti-refresh"></i> Regenerate
      </button>
      <button class="btn btn-outline" onclick="window.print()">
        <i class="ti ti-printer"></i> Print Plan
      </button>
    </div>
  `;

  planOut.innerHTML = daysHTML;
  planOut.style.display = 'block';
  planOut.scrollIntoView({ behavior: 'smooth', block: 'start' });
  showToast(`${days.length}-day study plan generated!`, 'success');
}
