// backend/routes/subjects.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const {
  getSubjects, createSubject, deleteSubject,
  uploadDocument, uploadMultiplePapers, getDocuments
} = require('../controllers/subjectController');

// All routes require authentication
router.use(auth);

router.get('/',         getSubjects);
router.post('/',        createSubject);
router.delete('/:id',   deleteSubject);
router.get('/:id/documents', getDocuments);

// File upload routes (multer handles the multipart parsing inside the controller)
router.post('/upload',           uploadDocument);
router.post('/upload-multiple',  uploadMultiplePapers);

module.exports = router;
