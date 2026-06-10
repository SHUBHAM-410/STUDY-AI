// backend/controllers/aiController.js — All AI Features (Gemini powered)

// ⚠️ DB DEPENDENCY
const db = require('../config/db');

// ⚠️ GEMINI API DEPENDENCY
const { callGemini, prompts } = require('../config/gemini');

// -------------------------------------------------------
// Helper: get extracted text from documents of a subject
// -------------------------------------------------------
async function getSubjectTexts(subjectId, userId) {
  // ⚠️ DB CALL
  const [docs] = await db.query(
    `SELECT type, extracted_text, filename 
     FROM documents 
     WHERE subject_id = ? AND user_id = ? AND extracted_text IS NOT NULL AND extracted_text != ''
     ORDER BY type, uploaded_at DESC`,
    [subjectId, userId]
  );

  const syllabusText = docs.filter(d => d.type === 'syllabus').map(d => d.extracted_text).join('\n\n');
  const papersText   = docs.filter(d => d.type === 'paper').map(d => d.extracted_text).join('\n\n---PAPER BREAK---\n\n');
  const notesText    = docs.filter(d => d.type === 'notes').map(d => d.extracted_text).join('\n\n');

  return { syllabusText, papersText, notesText };
}

// -------------------------------------------------------
// POST /api/ai/topics — Feature 1: Topic Predictor
// -------------------------------------------------------
exports.predictTopics = async (req, res) => {
  const { subjectId } = req.body;
  if (!subjectId) return res.status(400).json({ success: false, message: 'subjectId required.' });

  try {
    // Check for cached analysis (less than 24h old)
    // ⚠️ DB CALL
    const [cached] = await db.query(
      `SELECT topics_json FROM topic_analyses 
       WHERE subject_id = ? AND generated_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)
       ORDER BY generated_at DESC LIMIT 1`,
      [subjectId]
    );

    if (cached.length > 0) {
      return res.json({ success: true, data: JSON.parse(cached[0].topics_json), cached: true });
    }

    const { syllabusText, papersText } = await getSubjectTexts(subjectId, req.user.id);

    if (!syllabusText && !papersText) {
      return res.status(400).json({
        success: false,
        message: 'No documents found. Please upload syllabus and previous papers first.'
      });
    }

    // ⚠️ GEMINI API CALL
    const data = await callGemini(
      prompts.topicPredictor(syllabusText, papersText),
      true // expect JSON
    );

    // ⚠️ DB CALL — cache result
    await db.query(
      'INSERT INTO topic_analyses (subject_id, topics_json) VALUES (?, ?)',
      [subjectId, JSON.stringify(data)]
    );

    res.json({ success: true, data, cached: false });

  } catch (err) {
    console.error('Topic prediction error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// -------------------------------------------------------
// POST /api/ai/notes — Feature 2: Smart Notes Generator
// -------------------------------------------------------
exports.generateNotes = async (req, res) => {
  const { subjectId, topic, type = 'short' } = req.body;
  if (!subjectId || !topic) {
    return res.status(400).json({ success: false, message: 'subjectId and topic required.' });
  }

  try {
    // Check if notes already exist for this topic+type
    // ⚠️ DB CALL
    const [existing] = await db.query(
      'SELECT content FROM notes WHERE subject_id = ? AND user_id = ? AND topic = ? AND type = ?',
      [subjectId, req.user.id, topic, type]
    );

    if (existing.length > 0) {
      return res.json({ success: true, content: existing[0].content, cached: true });
    }

    const { syllabusText } = await getSubjectTexts(subjectId, req.user.id);

    // ⚠️ GEMINI API CALL
    const content = await callGemini(prompts.notesGenerator(topic, type, syllabusText));

    // ⚠️ DB CALL — save notes
    await db.query(
      'INSERT INTO notes (subject_id, user_id, topic, type, content) VALUES (?, ?, ?, ?, ?)',
      [subjectId, req.user.id, topic, type, content]
    );

    res.json({ success: true, content, cached: false });

  } catch (err) {
    console.error('Notes generation error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// -------------------------------------------------------
// POST /api/ai/quiz — Feature 3: Quiz Generator
// -------------------------------------------------------
exports.generateQuiz = async (req, res) => {
  const { subjectId, topic, type = 'mcq', count = 5 } = req.body;
  if (!subjectId || !topic) {
    return res.status(400).json({ success: false, message: 'subjectId and topic required.' });
  }

  try {
    // ⚠️ GEMINI API CALL
    const data = await callGemini(
      prompts.quizGenerator(topic, type, Math.min(count, 10)),
      true
    );

    // ⚠️ DB CALL — store quiz attempt record (score=null until submitted)
    await db.query(
      `INSERT INTO quiz_attempts (user_id, subject_id, topic, quiz_type, questions_json)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, subjectId, topic, type, JSON.stringify(data)]
    );

    res.json({ success: true, data });

  } catch (err) {
    console.error('Quiz generation error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// -------------------------------------------------------
// POST /api/ai/quiz/submit — save quiz score
// -------------------------------------------------------
exports.submitQuiz = async (req, res) => {
  const { quizId, score, total } = req.body;
  if (quizId === undefined || score === undefined || total === undefined) {
    return res.status(400).json({ success: false, message: 'quizId, score, total required.' });
  }

  try {
    // ⚠️ DB CALL
    await db.query(
      'UPDATE quiz_attempts SET score = ?, total = ? WHERE id = ? AND user_id = ?',
      [score, total, quizId, req.user.id]
    );
    res.json({ success: true, percentage: Math.round((score / total) * 100) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to save score.' });
  }
};

// -------------------------------------------------------
// POST /api/ai/analyze-papers — Feature 4: Paper Analysis
// -------------------------------------------------------
exports.analyzePapers = async (req, res) => {
  const { subjectId } = req.body;
  if (!subjectId) return res.status(400).json({ success: false, message: 'subjectId required.' });

  try {
    const { papersText } = await getSubjectTexts(subjectId, req.user.id);

    if (!papersText) {
      return res.status(400).json({
        success: false,
        message: 'No paper documents found. Upload previous year papers first.'
      });
    }

    // ⚠️ GEMINI API CALL
    const data = await callGemini(prompts.paperAnalysis(papersText), true);

    res.json({ success: true, data });

  } catch (err) {
    console.error('Paper analysis error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// -------------------------------------------------------
// POST /api/ai/study-plan — Feature 5: Study Plan Generator
// -------------------------------------------------------
exports.generateStudyPlan = async (req, res) => {
  const { subjectId, examDays, prepLevel } = req.body;
  if (!subjectId || !examDays || prepLevel === undefined) {
    return res.status(400).json({ success: false, message: 'subjectId, examDays, prepLevel required.' });
  }

  try {
    // Get top topics from cached analysis
    let topics = [];
    // ⚠️ DB CALL
    const [analysis] = await db.query(
      'SELECT topics_json FROM topic_analyses WHERE subject_id = ? ORDER BY generated_at DESC LIMIT 1',
      [subjectId]
    );

    if (analysis.length > 0) {
      const parsed = JSON.parse(analysis[0].topics_json);
      topics = (parsed.topics || []).map(t => t.name);
    }

    if (topics.length === 0) {
      topics = ['Core Concepts', 'Important Algorithms', 'Practical Applications', 'Previous Paper Topics'];
    }

    // ⚠️ GEMINI API CALL
    const data = await callGemini(
      prompts.studyPlan(topics, Math.min(examDays, 30), prepLevel),
      true
    );

    // ⚠️ DB CALL — save plan
    await db.query(
      `INSERT INTO study_plans (user_id, subject_id, exam_days, prep_level, plan_json)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE plan_json = VALUES(plan_json), created_at = NOW()`,
      [req.user.id, subjectId, examDays, prepLevel, JSON.stringify(data)]
    );

    res.json({ success: true, data });

  } catch (err) {
    console.error('Study plan error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// -------------------------------------------------------
// POST /api/ai/question-bank — Feature 6: Question Bank
// -------------------------------------------------------
exports.generateQuestionBank = async (req, res) => {
  const { subjectId } = req.body;
  if (!subjectId) return res.status(400).json({ success: false, message: 'subjectId required.' });

  try {
    const { syllabusText } = await getSubjectTexts(subjectId, req.user.id);

    // Get topics from analysis
    let topics = [];
    // ⚠️ DB CALL
    const [analysis] = await db.query(
      'SELECT topics_json FROM topic_analyses WHERE subject_id = ? ORDER BY generated_at DESC LIMIT 1',
      [subjectId]
    );
    if (analysis.length > 0) {
      topics = JSON.parse(analysis[0].topics_json).topics?.map(t => t.name) || [];
    }

    // ⚠️ GEMINI API CALL
    const data = await callGemini(
      prompts.questionBank(syllabusText, topics),
      true
    );

    res.json({ success: true, data });

  } catch (err) {
    console.error('Question bank error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// -------------------------------------------------------
// POST /api/ai/summarize — Feature 7: PDF Summary
// -------------------------------------------------------
exports.summarizePDF = async (req, res) => {
  const { subjectId, docType = 'notes' } = req.body;
  if (!subjectId) return res.status(400).json({ success: false, message: 'subjectId required.' });

  try {
    const texts = await getSubjectTexts(subjectId, req.user.id);
    const text = docType === 'syllabus' ? texts.syllabusText :
                 docType === 'paper'    ? texts.papersText :
                                          texts.notesText;

    if (!text) {
      return res.status(400).json({ success: false, message: `No ${docType} document found.` });
    }

    // ⚠️ GEMINI API CALL
    const summary = await callGemini(prompts.pdfSummary(text));

    res.json({ success: true, summary });

  } catch (err) {
    console.error('Summarize error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// -------------------------------------------------------
// POST /api/ai/doubt — Feature 8: Doubt Solver
// -------------------------------------------------------
exports.solveDoubt = async (req, res) => {
  const { question, subjectId, history = [] } = req.body;
  if (!question || !subjectId) {
    return res.status(400).json({ success: false, message: 'question and subjectId required.' });
  }

  try {
    // Get subject name
    // ⚠️ DB CALL
    const [subjects] = await db.query(
      'SELECT name FROM subjects WHERE id = ? AND user_id = ?',
      [subjectId, req.user.id]
    );
    const subjectName = subjects[0]?.name || 'Unknown Subject';

    // ⚠️ GEMINI API CALL
    const answer = await callGemini(
      prompts.doubtSolver(question, subjectName, history)
    );

    res.json({ success: true, answer });

  } catch (err) {
    console.error('Doubt solver error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// -------------------------------------------------------
// GET /api/ai/dashboard-stats — dashboard summary
// -------------------------------------------------------
exports.getDashboardStats = async (req, res) => {
  try {
    const userId = req.user.id;

    // ⚠️ DB CALLS — multiple parallel queries for efficiency
    const [
      [subjectRows],
      [quizRows],
      [notesRows],
      [planRows]
    ] = await Promise.all([
      db.query('SELECT COUNT(*) AS count FROM subjects WHERE user_id = ?', [userId]),
      db.query('SELECT AVG(score/total*100) AS avg_score, COUNT(*) AS total_quizzes FROM quiz_attempts WHERE user_id = ? AND score IS NOT NULL', [userId]),
      db.query('SELECT COUNT(*) AS count FROM notes WHERE user_id = ?', [userId]),
      db.query('SELECT plan_json FROM study_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [userId])
    ]);

    const avgScore = Math.round(quizRows[0]?.avg_score || 0);
    // Simple readiness formula: subjects * notes * quiz_score average
    const readiness = Math.min(100, Math.round(
      (subjectRows[0].count > 0 ? 20 : 0) +
      (notesRows[0].count * 5) +
      (avgScore * 0.6)
    ));

    res.json({
      success: true,
      stats: {
        subjects_count: subjectRows[0].count,
        notes_count: notesRows[0].count,
        avg_quiz_score: avgScore,
        total_quizzes: quizRows[0].total_quizzes,
        exam_readiness: readiness,
        has_study_plan: planRows.length > 0
      }
    });

  } catch (err) {
    console.error('Dashboard stats error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to fetch stats.' });
  }
};
