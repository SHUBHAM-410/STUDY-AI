// frontend/js/notes.js — Feature 2: Smart Notes Generator

async function generateNotes() {
  const subjectId = requireSubject();
  if (!subjectId) return;

  const topic = document.getElementById('notes-topic-input').value.trim();
  if (!topic) { showToast('Enter a topic name', 'warning'); return; }

  const type = document.getElementById('notes-type').value;
  const typeLabels = { short: 'Short Notes', '3mark': '3 Marks Answer', '7mark': '7 Marks Answer' };

  showLoading(`Generating ${typeLabels[type]} for "${topic}"...`);

  try {
    // ⚠️ API CALL — POST /api/ai/notes
    const data = await API.generateNotes({ subjectId, topic, type });

    const outputEl = document.getElementById('notes-output');
    document.getElementById('notes-output-title').textContent = `${topic} — ${typeLabels[type]}`;
    document.getElementById('notes-content').innerHTML = data.content;
    outputEl.style.display = 'block';

    if (data.cached) showToast('Loaded from saved notes', 'success');
    else showToast('Notes generated!', 'success');

    // Scroll to output
    outputEl.scrollIntoView({ behavior: 'smooth', block: 'start' });

  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}
