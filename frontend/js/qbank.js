// frontend/js/qbank.js — Feature 6: Question Bank Generator

let qbankData = [];

async function generateQuestionBank() {
  const subjectId = requireSubject();
  if (!subjectId) return;

  showLoading('Generating GTU-style question bank...');

  try {
    // ⚠️ API CALL — POST /api/ai/question-bank
    const data = await API.generateQBank({ subjectId });
    qbankData = data.data.questions || [];
    renderQBank('3');
    showToast(`${qbankData.length} questions generated!`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
    document.getElementById('qbank-content').innerHTML =
      `<div class="empty-state card"><i class="ti ti-alert-circle"></i><p>${err.message}</p></div>`;
  } finally {
    hideLoading();
  }
}

function renderQBank(marksFilter) {
  const uploadBanner = `
    <div class="card" style="margin-bottom:1rem;background:var(--accent-light);border-color:#c5c0f0;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div>
          <div style="font-size:14px;font-weight:700;color:var(--accent);"><i class="ti ti-upload"></i> Upload Syllabus for Better Questions</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">AI generates more accurate questions when syllabus PDF is uploaded</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="showPage('upload')">
          <i class="ti ti-upload"></i> Upload Docs
        </button>
      </div>
    </div>`;
  const filtered = qbankData.filter(q => String(q.marks) === marksFilter);
  const badgeClass = { '3': 'm3', '4': 'm4', '7': 'm7' };

  const tabsHTML = `
    <div class="qbank-tabs">
      <button class="qbank-tab ${marksFilter==='3'?'active':''}" onclick="renderQBank('3')">3 Marks (${qbankData.filter(q=>q.marks==3).length})</button>
      <button class="qbank-tab ${marksFilter==='4'?'active':''}" onclick="renderQBank('4')">4 Marks (${qbankData.filter(q=>q.marks==4).length})</button>
      <button class="qbank-tab ${marksFilter==='7'?'active':''}" onclick="renderQBank('7')">7 Marks (${qbankData.filter(q=>q.marks==7).length})</button>
    </div>`;

  const questionsHTML = filtered.length
    ? filtered.map(q => `
        <div class="qbank-item">
          <div class="qbank-item-header">
            <span class="marks-badge ${badgeClass[marksFilter]}">${q.marks} Marks</span>
            ${q.topic ? `<span class="qbank-topic-tag">${q.topic}</span>` : ''}
            ${q.type  ? `<span class="qbank-topic-tag">${q.type}</span>` : ''}
          </div>
          <div class="qbank-q">${q.question}</div>
          ${q.keywords?.length ? `
            <div class="qbank-keywords">
              ${q.keywords.map(k=>`<span class="keyword-tag">${k}</span>`).join('')}
            </div>` : ''}
        </div>`).join('')
    : `<div class="empty-state"><i class="ti ti-list"></i><p>No ${marksFilter}-mark questions generated.</p></div>`;

  const actionsHTML = `
    <div style="margin-top:1rem;display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-primary btn-sm" onclick="generateQuestionBank()">
        <i class="ti ti-refresh"></i> Regenerate Bank
      </button>
      <button class="btn btn-outline btn-sm" onclick="window.print()">
        <i class="ti ti-printer"></i> Print Question Bank
      </button>
    </div>`;

  document.getElementById('qbank-content').innerHTML = uploadBanner + tabsHTML + questionsHTML + actionsHTML;
}