// =============================================================
// backend/config/gemini.js — Google Gemini AI Configuration
// =============================================================
// ⚠️ SETUP REQUIRED:
//   1. Go to https://aistudio.google.com/app/apikey
//   2. Create an API key
//   3. Add to .env: GEMINI_API_KEY=your_key_here
// =============================================================

require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

// ⚠️ API key comes from .env — never hardcode it
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Using gemini-2.5-flash (latest stable as of June 2026)
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

// -------------------------------------------------------
// Core helper — call Gemini and return text
// -------------------------------------------------------
async function callGemini(prompt, expectJSON = false) {
  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    if (expectJSON) {
      // Strip markdown code fences if Gemini wraps JSON in ```json ... ```
      const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/,'').trim();
      return JSON.parse(clean);
    }
    return text;
  } catch (err) {
    // ⚠️ If GEMINI_API_KEY is wrong, you'll get 400/403 errors here
    console.error('Gemini API error:', err.message);
    throw new Error('AI service unavailable. Check GEMINI_API_KEY in .env');
  }
}

// -------------------------------------------------------
// Prompt builders — keep prompts consistent and testable
// -------------------------------------------------------

const prompts = {

  // Feature 1: Topic prediction from syllabus + papers
  topicPredictor(syllabusText, papersText) {
    return `
You are a GTU (Gujarat Technological University) exam expert.
Analyze the following syllabus and previous year question papers.
Identify important topics and predict their probability of appearing in the next exam.

SYLLABUS:
${syllabusText.slice(0, 3000)}

PREVIOUS PAPERS:
${papersText.slice(0, 4000)}

Return ONLY valid JSON (no markdown, no explanation) in this exact format:
{
  "topics": [
    {
      "name": "Topic Name",
      "probability": 95,
      "level": "very_high",
      "frequency": 8,
      "units": ["Unit 1"],
      "reason": "Appeared in 3/3 papers, covered heavily in syllabus"
    }
  ],
  "summary": "Brief analysis summary"
}

level must be one of: very_high (>80%), high (60-80%), medium (40-60%), low (<40%)
Sort topics by probability descending. Include 8-12 topics.
`;
  },

  // Feature 2: Smart notes generator
  notesGenerator(topic, type, syllabusContext = '') {
    const formats = {
      short: 'concise short notes with definition, key points, working, and example',
      '3mark': 'GTU 3-mark answer (80-100 words): definition and 2-3 key points',
      '7mark': 'GTU 7-mark answer (250-300 words): detailed explanation with definition, working/algorithm, advantages, disadvantages, example code/diagram description, applications'
    };
    return `
You are a GTU exam preparation expert.
Generate ${formats[type]} for the topic: "${topic}"
${syllabusContext ? `Context from syllabus: ${syllabusContext.slice(0, 500)}` : ''}

Format the response as clean HTML using only these tags: <h4>, <p>, <ul>, <li>, <code>, <strong>
Do NOT use markdown. Make it exam-ready and student-friendly.
Keep GTU exam pattern in mind — be precise and structured.
`;
  },

  // Feature 3: Quiz generator
  quizGenerator(topic, type, count = 5) {
    const typeInstructions = {
      mcq: `Generate ${count} multiple choice questions. Each with 4 options (A-D), correct answer index (0-3), and explanation.`,
      truefalse: `Generate ${count} true/false questions with correct answer (true/false) and explanation.`,
      fill: `Generate ${count} fill-in-the-blank questions with the blank shown as ___ and the correct answer.`,
      subjective: `Generate ${count} subjective questions: mix of 3-mark and 7-mark questions suitable for GTU exams.`
    };

    return `
You are a GTU exam question paper expert.
${typeInstructions[type]}
Topic: "${topic}"
Subject context: GTU Engineering exam

Return ONLY valid JSON (no markdown) in this format for type "${type}":

For mcq:
{"questions": [{"q": "question text", "options": ["A","B","C","D"], "correct": 1, "explanation": "why"}]}

For truefalse:
{"questions": [{"q": "statement", "correct": true, "explanation": "why"}]}

For fill:
{"questions": [{"q": "sentence with ___", "answer": "correct word", "hint": "brief hint"}]}

For subjective:
{"questions": [{"q": "question", "marks": 3, "keywords": ["key1","key2"], "model_answer": "model answer text"}]}
`;
  },

  // Feature 4: Paper analysis
  paperAnalysis(papersText) {
    return `
Analyze these GTU previous year question papers and extract topic frequency data.

PAPERS TEXT:
${papersText.slice(0, 5000)}

Return ONLY valid JSON:
{
  "topic_frequency": [
    {"topic": "AJAX", "count": 6, "marks_distribution": {"3": 2, "4": 2, "7": 2}}
  ],
  "unit_distribution": [
    {"unit": "Unit 1 - HTML/CSS", "percentage": 30}
  ],
  "mark_distribution": {"3mark": 50, "4mark": 30, "7mark": 20},
  "repeated_questions": ["question1", "question2"],
  "trend": "Brief trend analysis"
}
Sort topic_frequency by count descending. Include all identifiable topics.
`;
  },

  // Feature 5: Study plan generator
  studyPlan(topics, examDays, prepLevel) {
    return `
Create a personalized GTU exam study plan.

Topics to cover (sorted by importance): ${JSON.stringify(topics)}
Days until exam: ${examDays}
Current preparation level: ${prepLevel}%

Return ONLY valid JSON:
{
  "days": [
    {
      "day": 1,
      "title": "Day 1 — Focus Area",
      "topics": ["Topic A", "Topic B"],
      "hours": 4,
      "tasks": ["Read notes", "Solve 5 questions", "Revise formulas"]
    }
  ],
  "tips": ["Tip 1", "Tip 2"],
  "focus_areas": ["Most important topic to not skip"]
}
Last day should always be full revision + mock paper.
`;
  },

  // Feature 6: Question bank
  questionBank(syllabus, topics) {
    return `
Generate a complete GTU-style question bank based on this syllabus.

SYLLABUS TOPICS: ${topics.join(', ')}
SYLLABUS CONTEXT: ${syllabus.slice(0, 2000)}

Return ONLY valid JSON:
{
  "questions": [
    {
      "topic": "AJAX",
      "marks": 3,
      "question": "Define AJAX. List any two advantages.",
      "type": "definition",
      "keywords": ["asynchronous", "XMLHttpRequest", "server"]
    }
  ]
}
Generate: 8 questions of 3 marks, 5 questions of 4 marks, 5 questions of 7 marks.
Make questions realistic to GTU paper patterns.
`;
  },

  // Feature 7: PDF summary
  pdfSummary(text) {
    return `
You are helping a GTU engineering student prepare for exams.
Summarize the following notes/content into a concise study summary.

CONTENT:
${text.slice(0, 8000)}

Create a structured summary with:
- Key topics covered
- Important definitions
- Key formulas/algorithms
- Quick revision points

Format as clean HTML using <h4>, <p>, <ul>, <li>, <strong>, <code> only.
Keep it under 600 words but capture all exam-important points.
`;
  },

  // Feature 8: Doubt solver (chat)
  doubtSolver(question, subject, conversationHistory = []) {
    const history = conversationHistory.slice(-4).map(m =>
      `${m.role === 'user' ? 'Student' : 'AI'}: ${m.content}`
    ).join('\n');

    return `
You are a helpful GTU exam preparation tutor. 
Subject: ${subject}
${history ? `Previous conversation:\n${history}\n` : ''}

Student question: ${question}

Answer in a clear, student-friendly way:
1. Give a concise definition first
2. Explain the working/process
3. Give a simple real-world example
4. Add an "Exam Tip" at the end

Format response as clean HTML using <p>, <strong>, <ul>, <li>, <code> only.
Keep it under 250 words. Be encouraging and exam-focused.
`;
  }
};

module.exports = { callGemini, prompts };