# GTU Prep AI — Full Stack Project

## Project Structure
```
gtu-prep/
├── backend/
│   ├── server.js              # Express app entry point
│   ├── config/
│   │   ├── db.js              # ⚠️ MySQL connection — CONFIGURE THIS
│   │   └── gemini.js          # ⚠️ Gemini API setup — CONFIGURE THIS
│   ├── middleware/
│   │   ├── auth.js            # JWT authentication middleware
│   │   └── upload.js          # Multer PDF upload middleware
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── subjectController.js
│   │   ├── aiController.js
│   │   └── quizController.js
│   └── routes/
│       ├── auth.js
│       ├── subjects.js
│       ├── ai.js
│       └── quiz.js
├── frontend/
│   ├── index.html             # Login/Register page
│   ├── dashboard.html         # Main app shell
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── auth.js
│       ├── api.js             # Central API client
│       ├── dashboard.js
│       ├── topics.js
│       ├── notes.js
│       ├── quiz.js
│       ├── papers.js
│       ├── plan.js
│       ├── qbank.js
│       └── doubt.js
├── uploads/                   # PDF upload storage
├── package.json
└── .env.example

## ⚠️ SETUP STEPS (Changes You Need to Make)

### 1. Install dependencies
npm install

### 2. Configure .env file
cp .env.example .env
# Then edit .env with your values

### 3. MySQL Database Setup
# Run the SQL in backend/config/db.js comments
# Create database: gtu_prep

### 4. Gemini API Key
# Get from: https://aistudio.google.com/app/apikey
# Add to .env: GEMINI_API_KEY=your_key_here

### 5. Run the project
npm run dev
# Open: http://localhost:3000
```
