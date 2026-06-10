// frontend/js/quiz.js — Feature 3: AI Quiz Generator

let currentQuiz  = { questions: [], type: '', answers: [], quizId: null };
let currentScore = 0;

async function generateQuiz() {
  const subjectId = requireSubject();
  if (!subjectId) return;

  const topic = document.getElementById('quiz-topic-input').value.trim();
  if (!topic) { showToast('Enter a topic name', 'warning'); return; }

  const type  = document.getElementById('quiz-type').value;
  const count = parseInt(document.getElementById('quiz-count').value);

  showLoading(`Generating ${count} ${type.toUpperCase()} questions on "${topic}"...`);

  try {
    // ⚠️ API CALL — POST /api/ai/quiz
    const data = await API.generateQuiz({ subjectId, topic, type, count });

    currentQuiz = {
      questions: data.data.questions,
      type,
      answers: new Array(data.data.questions.length).fill(null),
      quizId: null, // quiz_attempts id — returned from backend if you store it
      topic
    };
    currentScore = 0;

    renderQuiz();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading();
  }
}

function renderQuiz() {
  const arena = document.getElementById('quiz-arena');
  const { questions, type } = currentQuiz;

  document.getElementById('quiz-header').innerHTML = `
    <div>
      <div class="quiz-progress">${type.toUpperCase()} · ${questions.length} questions</div>
      <div style="font-size:14px;font-weight:700;margin-top:2px">${currentQuiz.topic}</div>
    </div>
    <div class="quiz-score-badge" id="live-score">Score: 0/${questions.length}</div>
  `;

  const qContainer = document.getElementById('quiz-questions');
  qContainer.innerHTML = questions.map((q, i) => renderQuestion(q, i, type)).join('');

  document.getElementById('quiz-actions').style.display = 'block';
  document.getElementById('quiz-result').style.display  = 'none';
  arena.style.display = 'block';
  arena.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderQuestion(q, i, type) {
  if (type === 'mcq')       return renderMCQ(q, i);
  if (type === 'truefalse') return renderTF(q, i);
  if (type === 'fill')      return renderFill(q, i);
  if (type === 'subjective')return renderSubjective(q, i);
  return '';
}

function renderMCQ(q, i) {
  const letters = ['A','B','C','D'];
  return `
    <div class="quiz-q-block" id="qblock-${i}">
      <div class="quiz-q-num">Question ${i+1}</div>
      <div class="quiz-q-text">${q.q}</div>
      <div class="quiz-opts">
        ${q.options.map((opt, j) => `
          <div class="quiz-opt" id="opt-${i}-${j}" onclick="selectMCQ(${i}, ${j})">
            <div class="quiz-opt-letter">${letters[j]}</div>
            ${opt}
          </div>`).join('')}
      </div>
      <div class="quiz-explanation" id="exp-${i}">${q.explanation || ''}</div>
    </div>`;
}

function renderTF(q, i) {
  return `
    <div class="quiz-q-block" id="qblock-${i}">
      <div class="quiz-q-num">Question ${i+1}</div>
      <div class="quiz-q-text">${q.q}</div>
      <div class="tf-btns">
        <button class="tf-btn" id="tf-${i}-true"  onclick="selectTF(${i}, true)">✓ True</button>
        <button class="tf-btn" id="tf-${i}-false" onclick="selectTF(${i}, false)">✗ False</button>
      </div>
      <div class="quiz-explanation" id="exp-${i}">${q.explanation || ''}</div>
    </div>`;
}

function renderFill(q, i) {
  return `
    <div class="quiz-q-block" id="qblock-${i}">
      <div class="quiz-q-num">Question ${i+1}</div>
      <div class="quiz-q-text">${q.q}</div>
      ${q.hint ? `<div style="font-size:12px;color:var(--text-secondary);margin-bottom:6px;">Hint: ${q.hint}</div>` : ''}
      <div class="fill-answer-input">
        <input type="text" id="fill-${i}" placeholder="Type your answer..." style="max-width:300px">
      </div>
      <button class="btn btn-sm btn-outline fill-check-btn" onclick="checkFill(${i})">
        <i class="ti ti-check"></i> Check
      </button>
      <div class="quiz-explanation" id="exp-${i}"></div>
    </div>`;
}

function renderSubjective(q, i) {
  return `
    <div class="quiz-q-block" id="qblock-${i}">
      <div class="quiz-q-num">Question ${i+1} · <span class="marks-badge m${q.marks}" style="font-size:11px">${q.marks} Marks</span></div>
      <div class="quiz-q-text">${q.q}</div>
      <textarea id="sub-${i}" rows="4" placeholder="Write your answer here..."></textarea>
      <button class="btn btn-sm btn-outline" style="margin-top:6px" onclick="showModelAnswer(${i})">
        <i class="ti ti-eye"></i> Show Model Answer
      </button>
      <div class="quiz-explanation" id="exp-${i}">
        <strong>Model Answer:</strong><br>${q.model_answer || ''}
        ${q.keywords?.length ? `<br><br><strong>Key terms:</strong> ${q.keywords.join(', ')}` : ''}
      </div>
    </div>`;
}

// -------------------------------------------------------
// Answer selection handlers
// -------------------------------------------------------
function selectMCQ(qIndex, optIndex) {
  // Prevent re-answering
  if (currentQuiz.answers[qIndex] !== null) return;

  currentQuiz.answers[qIndex] = optIndex;
  const q = currentQuiz.questions[qIndex];

  // Style all options
  for (let j = 0; j < q.options.length; j++) {
    const el = document.getElementById(`opt-${qIndex}-${j}`);
    el.onclick = null;
    el.style.pointerEvents = 'none';
    if (j === q.correct)  el.classList.add('correct');
    if (j === optIndex && j !== q.correct) el.classList.add('wrong');
  }

  // Show explanation
  document.getElementById(`exp-${qIndex}`).style.display = 'block';

  // Update score
  if (optIndex === q.correct) currentScore++;
  document.getElementById('live-score').textContent =
    `Score: ${currentScore}/${currentQuiz.questions.length}`;
}

function selectTF(qIndex, answer) {
  if (currentQuiz.answers[qIndex] !== null) return;

  currentQuiz.answers[qIndex] = answer;
  const q = currentQuiz.questions[qIndex];
  const correct = q.correct === true || q.correct === 'true';

  const trueBtn  = document.getElementById(`tf-${qIndex}-true`);
  const falseBtn = document.getElementById(`tf-${qIndex}-false`);
  trueBtn.onclick = null; falseBtn.onclick = null;
  trueBtn.style.pointerEvents = 'none';
  falseBtn.style.pointerEvents = 'none';

  if (correct) trueBtn.classList.add('correct');
  else         falseBtn.classList.add('correct');

  if (answer !== correct) {
    (answer ? trueBtn : falseBtn).classList.add('wrong');
  } else {
    currentScore++;
  }

  document.getElementById(`exp-${qIndex}`).style.display = 'block';
  document.getElementById('live-score').textContent =
    `Score: ${currentScore}/${currentQuiz.questions.length}`;
}

function checkFill(qIndex) {
  const input = document.getElementById(`fill-${qIndex}`);
  const userAns = input.value.trim().toLowerCase();
  const q = currentQuiz.questions[qIndex];
  const correctAns = (q.answer || '').toLowerCase();
  const isCorrect = userAns.includes(correctAns) || correctAns.includes(userAns);

  const expEl = document.getElementById(`exp-${qIndex}`);
  if (isCorrect) {
    input.style.borderColor = 'var(--primary)';
    expEl.innerHTML = `✓ Correct! The answer is: <strong>${q.answer}</strong>`;
    if (currentQuiz.answers[qIndex] === null) { currentScore++; }
  } else {
    input.style.borderColor = 'var(--danger)';
    expEl.innerHTML = `✗ Not quite. The correct answer is: <strong>${q.answer}</strong>`;
  }
  expEl.style.display = 'block';
  currentQuiz.answers[qIndex] = userAns;

  document.getElementById('live-score').textContent =
    `Score: ${currentScore}/${currentQuiz.questions.length}`;
}

function showModelAnswer(qIndex) {
  document.getElementById(`exp-${qIndex}`).style.display = 'block';
  currentQuiz.answers[qIndex] = 'viewed';
}

// -------------------------------------------------------
// Submit quiz
// -------------------------------------------------------
async function submitQuiz() {
  const total    = currentQuiz.questions.length;
  const answered = currentQuiz.answers.filter(a => a !== null).length;

  if (answered < total) {
    const go = confirm(`You've answered ${answered}/${total} questions. Submit anyway?`);
    if (!go) return;
  }

  const pct = Math.round((currentScore / total) * 100);
  let emoji = pct >= 80 ? '🎉' : pct >= 60 ? '👍' : pct >= 40 ? '😐' : '📚';
  let msg   = pct >= 80 ? 'Excellent! You are well prepared.'
            : pct >= 60 ? 'Good job! A little more revision needed.'
            : pct >= 40 ? 'Decent effort. Focus on weak areas.'
            : 'Keep practicing! Review the topics again.';

  const resultEl = document.getElementById('quiz-result');
  resultEl.style.display = 'block';
  resultEl.style.background = pct >= 60 ? 'var(--primary-light)' : 'var(--danger-light)';
  resultEl.innerHTML = `
    <div class="result-score" style="color:${pct >= 60 ? 'var(--primary-dark)' : 'var(--danger)'}">${pct}%</div>
    <div class="result-label">${emoji} ${currentScore} / ${total} correct</div>
    <div class="result-msg">${msg}</div>
    <button class="btn btn-primary" style="margin-top:1rem" onclick="generateQuiz()">
      <i class="ti ti-refresh"></i> Try Again
    </button>`;

  document.getElementById('quiz-actions').style.display = 'none';

  // ⚠️ API CALL — POST /api/ai/quiz/submit (save score to DB)
  if (currentQuiz.quizId) {
    try {
      await API.submitQuiz({ quizId: currentQuiz.quizId, score: currentScore, total });
    } catch (_) { /* non-fatal */ }
  }
}
