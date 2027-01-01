// =============================================================
// backend/config/db.js — MySQL Database Configuration
// =============================================================
//   SETUP REQUIRED:
//   1. Install MySQL on your machine
//   2. Create a database: CREATE DATABASE gtu_prep;
//   3. Set DB_* variables in your .env file
//   4. Run: node backend/config/db.js  (creates all tables)
// =============================================================

require('dotenv').config();
const mysql = require('mysql2/promise');

// -------------------------------------------------------
//  CONNECTION POOL — values come from .env
// -------------------------------------------------------
const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 3306,
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',   // ⚠️ set in .env
  database: process.env.DB_NAME     || 'gtu_prep',
  ssl: process.env.DB_SSL === 'true'
  ? { minVersion: 'TLSv1.2' }
  : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4'
});

// -------------------------------------------------------
// Database schema — run once to create all tables
// -------------------------------------------------------
const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,
    branch      VARCHAR(50),
    semester    TINYINT,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS subjects (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT NOT NULL,
    name        VARCHAR(150) NOT NULL,
    branch      VARCHAR(50),
    semester    TINYINT,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS documents (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    subject_id   INT NOT NULL,
    user_id      INT NOT NULL,
    type         ENUM('syllabus','paper','notes') NOT NULL,
    filename     VARCHAR(255) NOT NULL,
    filepath     VARCHAR(500) NOT NULL,
    extracted_text LONGTEXT,
    uploaded_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS topic_analyses (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    subject_id   INT NOT NULL,
    topics_json  LONGTEXT NOT NULL,
    generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notes (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    subject_id   INT NOT NULL,
    user_id      INT NOT NULL,
    topic        VARCHAR(200) NOT NULL,
    type         ENUM('short','3mark','7mark') DEFAULT 'short',
    content      LONGTEXT NOT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT NOT NULL,
    subject_id   INT NOT NULL,
    topic        VARCHAR(200),
    quiz_type    ENUM('mcq','truefalse','fill','subjective') DEFAULT 'mcq',
    questions_json LONGTEXT NOT NULL,
    score        TINYINT,
    total        TINYINT,
    attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS study_plans (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT NOT NULL,
    subject_id   INT NOT NULL,
    exam_days    TINYINT NOT NULL,
    prep_level   TINYINT NOT NULL,
    plan_json    LONGTEXT NOT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
  );
`;

// Test connection and optionally create schema
async function initDB() {
  try {
    const conn = await pool.getConnection();
    console.log(' MySQL connected successfully');
    conn.release();

    // Run schema if called directly: node backend/config/db.js
    if (require.main === module) {
      const statements = SCHEMA_SQL.split(';').map(s => s.trim()).filter(Boolean);
      const conn2 = await pool.getConnection();
      for (const sql of statements) {
        await conn2.query(sql);
      }
      conn2.release();
      console.log(' All tables created successfully');
      process.exit(0);
    }
  } catch (err) {
    // ⚠️ If you see this error, check your .env DB_* values
    console.error('❌ MySQL connection failed:', err.message);
    if (require.main === module) process.exit(1);
  }
}

initDB();

module.exports = pool;
