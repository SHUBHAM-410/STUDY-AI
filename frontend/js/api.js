// frontend/js/api.js — Central API Client
// All backend calls go through this file

// ⚠️ CHANGE THIS in production to your actual domain
const API_BASE = 'http://localhost:3000/api';

// -------------------------------------------------------
// Token management
// -------------------------------------------------------
const Auth = {
  getToken: ()  => localStorage.getItem('gtu_token'),
  setToken: (t) => localStorage.setItem('gtu_token', t),
  removeToken: ()=> localStorage.removeItem('gtu_token'),
  getUser: ()   => JSON.parse(localStorage.getItem('gtu_user') || 'null'),
  setUser: (u)  => localStorage.setItem('gtu_user', JSON.stringify(u)),
  removeUser: ()=> localStorage.removeItem('gtu_user'),
  isLoggedIn: ()=> !!localStorage.getItem('gtu_token'),
  logout: () => {
    localStorage.removeItem('gtu_token');
    localStorage.removeItem('gtu_user');
    localStorage.removeItem('gtu_active_subject');
    window.location.href = '/index.html';
  }
};

// -------------------------------------------------------
// Core fetch wrapper
// -------------------------------------------------------
async function apiFetch(endpoint, options = {}) {
  const token = Auth.getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const data = await res.json();

    // Auto-logout on 401 (expired/invalid token)
    if (res.status === 401) {
      showToast('Session expired. Please login again.', 'error');
      setTimeout(() => Auth.logout(), 1500);
      throw new Error('Unauthorized');
    }

    if (!data.success) throw new Error(data.message || 'Request failed');
    return data;

  } catch (err) {
    if (err.message !== 'Unauthorized') {
      console.error(`API Error [${endpoint}]:`, err.message);
    }
    throw err;
  }
}

// -------------------------------------------------------
// File upload (multipart/form-data)
// -------------------------------------------------------
async function apiUpload(endpoint, formData) {
  const token = Auth.getToken();
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  // Don't set Content-Type — browser sets it with boundary for FormData

  const res  = await fetch(`${API_BASE}${endpoint}`, { method: 'POST', headers, body: formData });
  const data = await res.json();
  if (!data.success) throw new Error(data.message || 'Upload failed');
  return data;
}

// -------------------------------------------------------
// API Methods — one per backend route
// -------------------------------------------------------
const API = {
  // Auth
  register: (body)  => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login:    (body)  => apiFetch('/auth/login',    { method: 'POST', body: JSON.stringify(body) }),
  getMe:    ()      => apiFetch('/auth/me'),

  // Subjects
  getSubjects:   ()    => apiFetch('/subjects'),
  createSubject: (body)=> apiFetch('/subjects', { method: 'POST', body: JSON.stringify(body) }),
  deleteSubject: (id)  => apiFetch(`/subjects/${id}`, { method: 'DELETE' }),
  getDocuments:  (id)  => apiFetch(`/subjects/${id}/documents`),

  // File uploads
  uploadSingle:   (fd) => apiUpload('/subjects/upload', fd),
  uploadMultiple: (fd) => apiUpload('/subjects/upload-multiple', fd),

  // AI Features
  dashboardStats:   ()    => apiFetch('/ai/dashboard-stats'),
  predictTopics:    (body)=> apiFetch('/ai/topics',        { method: 'POST', body: JSON.stringify(body) }),
  generateNotes:    (body)=> apiFetch('/ai/notes',         { method: 'POST', body: JSON.stringify(body) }),
  generateQuiz:     (body)=> apiFetch('/ai/quiz',          { method: 'POST', body: JSON.stringify(body) }),
  submitQuiz:       (body)=> apiFetch('/ai/quiz/submit',   { method: 'POST', body: JSON.stringify(body) }),
  analyzePapers:    (body)=> apiFetch('/ai/analyze-papers',{ method: 'POST', body: JSON.stringify(body) }),
  generateStudyPlan:(body)=> apiFetch('/ai/study-plan',    { method: 'POST', body: JSON.stringify(body) }),
  generateQBank:    (body)=> apiFetch('/ai/question-bank', { method: 'POST', body: JSON.stringify(body) }),
  summarizePDF:     (body)=> apiFetch('/ai/summarize',     { method: 'POST', body: JSON.stringify(body) }),
  solveDoubt:       (body)=> apiFetch('/ai/doubt',         { method: 'POST', body: JSON.stringify(body) }),
};

// -------------------------------------------------------
// UI Helpers (used across all pages)
// -------------------------------------------------------
function showLoading(text = 'AI is analyzing...') {
  document.getElementById('ai-loading').style.display = 'flex';
  document.getElementById('loading-text').textContent = text;
}
function hideLoading() {
  document.getElementById('ai-loading').style.display = 'none';
}

let toastTimer;
function showToast(message, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('show'); }, 3000);
}

function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`page-${pageId}`)?.classList.add('active');
  document.querySelector(`.nav-item[data-page="${pageId}"]`)?.classList.add('active');
}

function getActiveSubjectId() {
  const val = document.getElementById('subject-select')?.value;
  return val ? parseInt(val) : null;
}

function requireSubject() {
  const id = getActiveSubjectId();
  if (!id) {
    showToast('Please select a subject first', 'warning');
    return null;
  }
  return id;
}

// Color helpers for probability bars
function probColor(pct) {
  if (pct >= 80) return '#1D9E75';
  if (pct >= 60) return '#5DCAA5';
  if (pct >= 40) return '#EF9F27';
  return '#E24B4A';
}
function levelClass(level) {
  const map = { very_high: 'very-high', high: 'high', medium: 'medium', low: 'low' };
  return `chip-${map[level] || 'low'}`;
}
function levelLabel(level) {
  const map = { very_high: 'Very High ⭐', high: 'High', medium: 'Medium', low: 'Low' };
  return map[level] || level;
}
function levelTagStyle(level) {
  const map = {
    very_high: 'background:#C8F5E3;color:#084D38',
    high:      'background:#D5EDA3;color:#2A4A0F',
    medium:    'background:#FAEEDA;color:#633806',
    low:       'background:#FCEBEB;color:#791F1F'
  };
  return map[level] || map.low;
}

function barColor(index) {
  const colors = ['#1D9E75','#5DCAA5','#534AB7','#EF9F27','#E24B4A','#7F77DD','#1D9E75','#EF9F27'];
  return colors[index % colors.length];
}

// Animate progress bars after inserting into DOM
function animateBars() {
  setTimeout(() => {
    document.querySelectorAll('.prob-fill[data-width]').forEach(el => {
      el.style.width = el.dataset.width + '%';
    });
    document.querySelectorAll('.chart-bar-fill[data-width]').forEach(el => {
      el.style.width = el.dataset.width + '%';
    });
    document.querySelectorAll('.spr-fill[data-width]').forEach(el => {
      el.style.width = el.dataset.width + '%';
    });
    document.querySelectorAll('.progress-fill[data-width]').forEach(el => {
      el.style.width = el.dataset.width + '%';
    });
  }, 100);
}
