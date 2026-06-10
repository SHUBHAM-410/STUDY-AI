// backend/controllers/subjectController.js — Subjects & Document Upload

const fs = require('fs');
const pdfParse = require('pdf-parse');
const { handleUpload, uploadSingle, uploadMultiple } = require('../middleware/upload');

// ⚠️ DB DEPENDENCY
const db = require('../config/db');

// -------------------------------------------------------
// GET /api/subjects — list user's subjects
// -------------------------------------------------------
exports.getSubjects = async (req, res) => {
  try {
    // ⚠️ DB CALL
    const [subjects] = await db.query(
      `SELECT s.*, 
        COUNT(DISTINCT d.id) AS doc_count,
        (SELECT COUNT(*) FROM notes n WHERE n.subject_id = s.id) AS notes_count
       FROM subjects s
       LEFT JOIN documents d ON d.subject_id = s.id
       WHERE s.user_id = ?
       GROUP BY s.id
       ORDER BY s.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, subjects });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to fetch subjects.' });
  }
};

// -------------------------------------------------------
// POST /api/subjects — create a new subject
// -------------------------------------------------------
exports.createSubject = async (req, res) => {
  const { name, branch, semester } = req.body;
  if (!name) return res.status(400).json({ success: false, message: 'Subject name required.' });

  try {
    // ⚠️ DB CALL
    const [result] = await db.query(
      'INSERT INTO subjects (user_id, name, branch, semester) VALUES (?, ?, ?, ?)',
      [req.user.id, name, branch || req.user.branch, semester || req.user.semester]
    );
    res.status(201).json({
      success: true,
      message: 'Subject created.',
      subject: { id: result.insertId, name, branch, semester }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to create subject.' });
  }
};

// -------------------------------------------------------
// DELETE /api/subjects/:id
// -------------------------------------------------------
exports.deleteSubject = async (req, res) => {
  try {
    // Verify ownership
    // ⚠️ DB CALL
    const [rows] = await db.query(
      'SELECT id FROM subjects WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    // ⚠️ DB CALL — cascade deletes documents, notes, analyses
    await db.query('DELETE FROM subjects WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Subject deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete subject.' });
  }
};

// -------------------------------------------------------
// POST /api/subjects/:id/upload — upload PDF and extract text
// -------------------------------------------------------
exports.uploadDocument = async (req, res) => {
  try {
    await handleUpload(uploadSingle)(req, res);
  } catch (uploadErr) {
    return res.status(400).json({ success: false, message: uploadErr.message });
  }

  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file uploaded.' });
  }

  const { subjectId, type } = req.body;
  if (!subjectId || !type) {
    return res.status(400).json({ success: false, message: 'subjectId and type are required.' });
  }
  if (!['syllabus', 'paper', 'notes'].includes(type)) {
    return res.status(400).json({ success: false, message: 'type must be syllabus, paper, or notes.' });
  }

  try {
    // Extract text from PDF
    let extractedText = '';
    try {
      const pdfBuffer = fs.readFileSync(req.file.path);
      const pdfData = await pdfParse(pdfBuffer);
      extractedText = pdfData.text || '';
    } catch (pdfErr) {
      console.warn('PDF text extraction failed (continuing):', pdfErr.message);
      // Non-fatal — store file even if text extraction fails
    }

    // ⚠️ DB CALL — save document record
    const [result] = await db.query(
      `INSERT INTO documents (subject_id, user_id, type, filename, filepath, extracted_text)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [subjectId, req.user.id, type, req.file.originalname, req.file.path, extractedText]
    );

    res.status(201).json({
      success: true,
      message: 'File uploaded and text extracted.',
      document: {
        id: result.insertId,
        filename: req.file.originalname,
        type,
        textLength: extractedText.length
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Upload processing failed.' });
  }
};

// -------------------------------------------------------
// POST /api/subjects/:id/upload-multiple — upload multiple papers
// -------------------------------------------------------
exports.uploadMultiplePapers = async (req, res) => {
  try {
    await handleUpload(uploadMultiple)(req, res);
  } catch (uploadErr) {
    return res.status(400).json({ success: false, message: uploadErr.message });
  }

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ success: false, message: 'No files uploaded.' });
  }

  const { subjectId } = req.body;
  if (!subjectId) {
    return res.status(400).json({ success: false, message: 'subjectId required.' });
  }

  const results = [];

  for (const file of req.files) {
    let extractedText = '';
    try {
      const buf = fs.readFileSync(file.path);
      const pdfData = await pdfParse(buf);
      extractedText = pdfData.text || '';
    } catch (e) {
      console.warn(`Text extraction failed for ${file.originalname}`);
    }

    try {
      // ⚠️ DB CALL
      const [r] = await db.query(
        `INSERT INTO documents (subject_id, user_id, type, filename, filepath, extracted_text)
         VALUES (?, ?, 'paper', ?, ?, ?)`,
        [subjectId, req.user.id, file.originalname, file.path, extractedText]
      );
      results.push({ id: r.insertId, filename: file.originalname, textLength: extractedText.length });
    } catch (dbErr) {
      console.error('DB insert failed for:', file.originalname);
    }
  }

  res.status(201).json({ success: true, message: `${results.length} files uploaded.`, documents: results });
};

// -------------------------------------------------------
// GET /api/subjects/:id/documents — list docs for a subject
// -------------------------------------------------------
exports.getDocuments = async (req, res) => {
  try {
    // ⚠️ DB CALL
    const [docs] = await db.query(
      `SELECT id, type, filename, 
        CHAR_LENGTH(extracted_text) AS text_length, 
        uploaded_at 
       FROM documents 
       WHERE subject_id = ? AND user_id = ?
       ORDER BY uploaded_at DESC`,
      [req.params.id, req.user.id]
    );
    res.json({ success: true, documents: docs });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch documents.' });
  }
};
