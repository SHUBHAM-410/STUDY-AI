// frontend/js/dashboard.js — Main app init, navigation, subjects, upload

// -------------------------------------------------------
// Auth guard — redirect to login if not authenticated
// -------------------------------------------------------
if (!Auth.isLoggedIn()) {
  window.location.href = '/index.html';
}

const user = Auth.getUser();

// -------------------------------------------------------
// App Init
// -------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  // Set user info in sidebar
  document.getElementById('sb-user-name').textContent = user?.name?.split(' ')[0] || 'User';
  document.getElementById('sb-context').textContent =
    `${user?.branch || '—'} · Sem ${user?.semester || '—'}`;

  // Wire up sidebar navigation
  document.querySelectorAll('.nav-item[data-page]').forEach(btn => {
    btn.addEventListener('click', () => {
      showPage(btn.dataset.page);
      onPageEnter(btn.dataset.page);
    });
  });

  // Load subjects dropdown, then load dashboard
  loadSubjects().then(() => {
    loadDashboard();
    onPageEnter('dashboard');
  });
});

function logout() {
  Auth.logout();
}

// -------------------------------------------------------
// Page enter hooks — called when user navigates to a page
// -------------------------------------------------------
function onPageEnter(page) {
  const subjectId = getActiveSubjectId();
  if (page === 'dashboard') loadDashboard();
  if (page === 'upload' && subjectId) loadDocuments(subjectId);
  if (page === 'topics')  injectUploadBanner('topics-content', 'Upload Syllabus + Papers First', 'AI needs your GTU syllabus and previous papers to predict important topics');
  if (page === 'papers')  injectUploadBanner('papers-content', 'Upload Previous Year Papers', 'Add Summer/Winter question papers for frequency and pattern analysis');
  if (page === 'qbank')   injectUploadBanner('qbank-content',  'Upload Syllabus for Better Questions', 'AI generates GTU-style questions based on your actual syllabus topics');
  if (page === 'notes')   injectUploadBanner('page-notes',     'Upload Syllabus for Smart Notes', 'Notes will be more accurate if syllabus PDF is uploaded first');
  if (page === 'plan')    injectUploadBanner('plan-output',    'Run Topic Prediction First', 'Study plan uses predicted topics — go to Topic Predictor first for best results');
}

// Inject a persistent upload shortcut banner at top of page container
function injectUploadBanner(containerId, title, subtitle) {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (container.querySelector('.upload-shortcut-banner')) return; // no duplicates

  const banner = document.createElement('div');
  banner.className = 'upload-shortcut-banner';
  banner.innerHTML = `
    <div style="background:var(--accent-light);border:1.5px solid #c5c0f0;border-radius:var(--radius-lg);padding:1rem 1.25rem;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:1rem;">
      <div>
        <div style="font-size:14px;font-weight:700;color:var(--accent);display:flex;align-items:center;gap:6px;">
          <i class='ti ti-upload'></i> ${title}
        </div>
        <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${subtitle}</div>
      </div>
      <button class="btn btn-primary btn-sm" onclick="document.querySelector('.nav-item[data-page=upload]').click();">
        <i class='ti ti-upload'></i> Upload Docs
      </button>
    </div>`;

  container.insertBefore(banner, container.firstChild);
}

// -------------------------------------------------------
// Subject selector
// -------------------------------------------------------
let subjects = [];

async function loadSubjects() {
  try {
    // ⚠️ API CALL — GET /api/subjects
    const data = await API.getSubjects();
    subjects = data.subjects || [];
    renderSubjectDropdown(subjects);
  } catch (err) {
    console.error('Failed to load subjects:', err.message);
  }
}

function renderSubjectDropdown(list) {
  const sel = document.getElementById('subject-select');
  const saved = localStorage.getItem('gtu_active_subject');
  sel.innerHTML = '<option value="">— Select Subject —</option>';
  list.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = `${s.name} (Sem ${s.semester || user?.semester})`;
    if (String(s.id) === saved) opt.selected = true;
    sel.appendChild(opt);
  });
}

function onSubjectChange() {
  const id = document.getElementById('subject-select').value;
  localStorage.setItem('gtu_active_subject', id);
  // Update topic suggestions datalist for notes/quiz
  updateTopicSuggestions();
  // Refresh current page
  const activePage = document.querySelector('.page.active')?.id?.replace('page-','');
  if (activePage) onPageEnter(activePage);
}

async function createSubject() {
  const name = document.getElementById('new-subject-name').value.trim();
  if (!name) { showToast('Enter a subject name', 'warning'); return; }

  try {
    // ⚠️ API CALL — POST /api/subjects
    const data = await API.createSubject({
      name,
      branch: user?.branch,
      semester: user?.semester
    });
    document.getElementById('new-subject-name').value = '';
    showToast(`Subject "${name}" added!`, 'success');
    await loadSubjects();
    // Auto-select the new subject
    document.getElementById('subject-select').value = data.subject.id;
    onSubjectChange();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Populate datalist for notes/quiz topic inputs
function updateTopicSuggestions() {
  // Will be populated after topic prediction runs
  const saved = localStorage.getItem(`topics_${getActiveSubjectId()}`);
  if (!saved) return;
  try {
    const topics = JSON.parse(saved);
    const dl = document.getElementById('topic-suggestions');
    dl.innerHTML = '';
    topics.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.name;
      dl.appendChild(opt);
    });
  } catch (_) {}
}

// -------------------------------------------------------
// Dashboard stats & readiness ring
// -------------------------------------------------------
async function loadDashboard() {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('dash-greeting').textContent = `${greeting}, ${user?.name?.split(' ')[0] || 'Student'}! 👋`;
  document.getElementById('dash-subtitle').textContent =
    `${user?.branch} · Sem ${user?.semester} · Keep it up!`;

  try {
    // ⚠️ API CALL — GET /api/ai/dashboard-stats
    const data = await API.dashboardStats();
    const s = data.stats;

    document.getElementById('stat-subjects').textContent  = s.subjects_count || 0;
    document.getElementById('stat-notes').textContent     = s.notes_count || 0;
    document.getElementById('stat-quiz').textContent      = `${s.avg_quiz_score || 0}%`;
    document.getElementById('stat-readiness').textContent = `${s.exam_readiness || 0}%`;

    // Animate readiness ring
    setReadinessRing(s.exam_readiness || 0);

    // Subject progress bars
    renderSubjectProgressRows();

  } catch (err) {
    console.error('Dashboard stats failed:', err.message);
    // Still show subjects list even if stats fail
    renderSubjectProgressRows();
  }
}

function setReadinessRing(pct) {
  const circ = 2 * Math.PI * 56; // r=56
  const arc  = document.getElementById('readiness-arc');
  if (arc) {
    arc.style.strokeDashoffset = circ - (circ * pct / 100);
  }
  document.getElementById('readiness-pct').textContent = `${pct}%`;
}

function renderSubjectProgressRows() {
  const container = document.getElementById('dash-subjects-list');
  if (!subjects.length) {
    container.innerHTML = `<div class="empty-state"><i class="ti ti-books"></i><p>No subjects yet. <a href="#" onclick="showPage('upload')">Add your first subject</a></p></div>`;
    return;
  }
  const colors = ['var(--primary)', 'var(--accent)', 'var(--amber)', 'var(--danger)', '#5DCAA5'];
  container.innerHTML = subjects.map((s, i) => {
    const pct = Math.min(100, (s.notes_count || 0) * 10 + (s.doc_count || 0) * 5);
    return `
      <div class="subject-progress-row">
        <span class="spr-name">${s.name}</span>
        <div class="spr-bar">
          <div class="spr-fill" data-width="${pct}" style="width:0%;background:${colors[i % colors.length]}"></div>
        </div>
        <span class="spr-pct">${pct}%</span>
      </div>`;
  }).join('');
  animateBars();
}

// -------------------------------------------------------
// UPLOAD PAGE
// -------------------------------------------------------
function triggerUpload(type) {
  const subjectId = requireSubject();
  if (!subjectId) return;
  document.getElementById(`file-${type}`).click();
}

async function uploadFile(type) {
  const subjectId = requireSubject();
  if (!subjectId) return;

  const fileInput = document.getElementById(`file-${type}`);
  const file = fileInput.files[0];
  if (!file) return;

  showLoading(`Uploading ${type} PDF and extracting text...`);
  const fd = new FormData();
  fd.append('file', file);
  fd.append('subjectId', subjectId);
  fd.append('type', type);

  try {
    // ⚠️ API CALL — POST /api/subjects/upload
    const data = await API.uploadSingle(fd);
    showToast(`${file.name} uploaded! (${data.document.textLength} chars extracted)`, 'success');
    // Show pill
    document.getElementById(`uploaded-${type}`).innerHTML +=
      `<div class="file-pill"><i class="ti ti-check"></i>${file.name}</div>`;
    loadDocuments(subjectId);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
    fileInput.value = '';
  }
}

async function uploadFiles(type) {
  const subjectId = requireSubject();
  if (!subjectId) return;

  const fileInput = document.getElementById(`file-${type}`);
  const files = Array.from(fileInput.files);
  if (!files.length) return;

  showLoading(`Uploading ${files.length} papers...`);
  const fd = new FormData();
  files.forEach(f => fd.append('files', f));
  fd.append('subjectId', subjectId);

  try {
    // ⚠️ API CALL — POST /api/subjects/upload-multiple
    const data = await API.uploadMultiple(fd);
    showToast(`${data.documents.length} papers uploaded!`, 'success');
    const container = document.getElementById('uploaded-papers');
    data.documents.forEach(d => {
      container.innerHTML += `<div class="file-pill"><i class="ti ti-check"></i>${d.filename}</div>`;
    });
    loadDocuments(subjectId);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
    fileInput.value = '';
  }
}

async function loadDocuments(subjectId) {
  const container = document.getElementById('docs-list');
  try {
    // ⚠️ API CALL — GET /api/subjects/:id/documents
    const data = await API.getDocuments(subjectId);
    const docs = data.documents || [];

    if (!docs.length) {
      container.innerHTML = `<div class="empty-state"><i class="ti ti-file"></i><p>No documents uploaded yet.</p></div>`;
      return;
    }

    container.innerHTML = `
      <table class="docs-table">
        <thead><tr><th>File</th><th>Type</th><th>Size (chars)</th><th>Uploaded</th></tr></thead>
        <tbody>
          ${docs.map(d => `
            <tr>
              <td>${d.filename}</td>
              <td><span class="doc-type-badge ${d.type}">${d.type}</span></td>
              <td class="font-mono">${(d.text_length || 0).toLocaleString()}</td>
              <td class="text-muted text-sm">${new Date(d.uploaded_at).toLocaleDateString()}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>`;
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><i class="ti ti-alert-circle"></i><p>${err.message}</p></div>`;
  }
}