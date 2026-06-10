// backend/routes/ai.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const {
  predictTopics, generateNotes, generateQuiz, submitQuiz,
  analyzePapers, generateStudyPlan, generateQuestionBank,
  summarizePDF, solveDoubt, getDashboardStats
} = require('../controllers/aiController');

// All AI routes require authentication
router.use(auth);

router.get( '/dashboard-stats', getDashboardStats);
router.post('/topics',          predictTopics);
router.post('/notes',           generateNotes);
router.post('/quiz',            generateQuiz);
router.post('/quiz/submit',     submitQuiz);
router.post('/analyze-papers',  analyzePapers);
router.post('/study-plan',      generateStudyPlan);
router.post('/question-bank',   generateQuestionBank);
router.post('/summarize',       summarizePDF);
router.post('/doubt',           solveDoubt);

module.exports = router;
