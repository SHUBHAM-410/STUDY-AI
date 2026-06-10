// backend/server.js — Express Application Entry Point

require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const path       = require('path');
const rateLimit  = require('express-rate-limit');

const app = express();

// -------------------------------------------------------
// Security & CORS
// -------------------------------------------------------
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? ['https://yourdomain.com']   // ⚠️ CHANGE THIS in production
    : '*',
  methods: ['GET','POST','PUT','DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting — prevents abuse of AI endpoints (expensive API calls)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_REQUESTS) || 100,
  message: { success: false, message: 'Too many requests. Please try again later.' }
});

// Stricter limit on AI endpoints (each call uses Gemini API tokens)
const aiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: { success: false, message: 'AI request limit reached. Wait a moment and try again.' }
});

app.use(limiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// -------------------------------------------------------
// Serve static frontend files
// -------------------------------------------------------
app.use(express.static(path.join(__dirname, '../frontend')));

// -------------------------------------------------------
// API Routes
// -------------------------------------------------------
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/subjects', require('./routes/subjects'));
app.use('/api/ai',       aiLimiter, require('./routes/ai'));

// -------------------------------------------------------
// Health check endpoint
// -------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'GTU Prep AI',
    timestamp: new Date().toISOString(),
    // ⚠️ Remove geminiConfigured in production (info leak)
    geminiConfigured: !!process.env.GEMINI_API_KEY
  });
});

// -------------------------------------------------------
// SPA fallback — all unknown routes serve dashboard.html
// -------------------------------------------------------
app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ success: false, message: 'API endpoint not found.' });
  }
  res.sendFile(path.join(__dirname, '../frontend/dashboard.html'));
});

// -------------------------------------------------------
// Global error handler
// -------------------------------------------------------
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.stack);
  res.status(500).json({ success: false, message: 'Something went wrong on the server.' });
});

// -------------------------------------------------------
// Start server
// -------------------------------------------------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 GTU Prep AI running at http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/api/health`);
  console.log(`⚠️  Make sure .env is configured with DB and Gemini API key\n`);
});

module.exports = app;
