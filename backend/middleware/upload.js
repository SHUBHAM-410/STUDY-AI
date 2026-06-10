// backend/middleware/upload.js — Multer PDF Upload Middleware

require('dotenv').config();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure uploads directory exists
const uploadDir = process.env.UPLOAD_DIR || './uploads';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Organize uploads by user ID
    const userDir = path.join(uploadDir, String(req.user?.id || 'temp'));
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });
    cb(null, userDir);
  },
  filename: (req, file, cb) => {
    // Unique filename: timestamp_originalname
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${safeName}`);
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype === 'application/pdf') {
    cb(null, true);
  } else {
    cb(new Error('Only PDF files are allowed'), false);
  }
};

const maxSizeMB = parseInt(process.env.MAX_FILE_SIZE_MB) || 20;

// For single file uploads
const uploadSingle = multer({
  storage,
  fileFilter,
  limits: { fileSize: maxSizeMB * 1024 * 1024 }
}).single('file');

// For multiple papers (up to 5)
const uploadMultiple = multer({
  storage,
  fileFilter,
  limits: { fileSize: maxSizeMB * 1024 * 1024 }
}).array('files', 5);

// Wrap multer in promise for better error handling
const handleUpload = (uploadFn) => (req, res) =>
  new Promise((resolve, reject) => {
    uploadFn(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          reject(new Error(`File too large. Max size: ${maxSizeMB}MB`));
        } else {
          reject(new Error(err.message));
        }
      } else if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });

module.exports = { uploadSingle, uploadMultiple, handleUpload };
