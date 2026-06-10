// frontend/js/auth.js — Login & Register logic

// Redirect to dashboard if already logged in
if (localStorage.getItem('gtu_token')) {
  window.location.href = '/dashboard.html';
}

function switchTab(tab) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.form-panel').forEach(p => p.classList.remove('active'));
  document.querySelector(`.auth-tab[onclick="switchTab('${tab}')"]`).classList.add('active');
  document.getElementById(`${tab}-form`).classList.add('active');
  clearMsg();
}

function showMsg(text, type) {
  const el = document.getElementById('auth-msg');
  el.textContent = text;
  el.className = `auth-msg ${type}`;
  el.style.display = 'block';
}
function clearMsg() {
  const el = document.getElementById('auth-msg');
  el.style.display = 'none';
}

async function handleLogin(e) {
  e.preventDefault();
  clearMsg();
  const btn = document.getElementById('login-btn');
  btn.disabled = true;
  btn.textContent = 'Logging in...';

  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-pass').value;

  try {
    // ⚠️ API CALL — POST /api/auth/login
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();

    if (!data.success) {
      showMsg(data.message || 'Login failed', 'error');
      return;
    }

    // Save to localStorage
    localStorage.setItem('gtu_token', data.token);
    localStorage.setItem('gtu_user', JSON.stringify(data.user));
    showMsg('Login successful! Redirecting...', 'success');
    setTimeout(() => { window.location.href = '/dashboard.html'; }, 800);

  } catch (err) {
    showMsg('Cannot connect to server. Make sure backend is running on port 3000.', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="ti ti-login"></i> Login';
  }
}

async function handleRegister(e) {
  e.preventDefault();
  clearMsg();
  const btn = document.getElementById('reg-btn');
  btn.disabled = true;
  btn.textContent = 'Creating account...';

  const name     = document.getElementById('reg-name').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const branch   = document.getElementById('reg-branch').value;
  const semester = parseInt(document.getElementById('reg-sem').value);
  const password = document.getElementById('reg-pass').value;

  if (!branch || !semester) {
    showMsg('Please select branch and semester', 'error');
    btn.disabled = false;
    btn.innerHTML = '<i class="ti ti-user-plus"></i> Create Account';
    return;
  }

  try {
    // ⚠️ API CALL — POST /api/auth/register
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, branch, semester })
    });
    const data = await res.json();

    if (!data.success) {
      const msg = data.errors ? data.errors.map(e => e.msg).join(', ') : data.message;
      showMsg(msg || 'Registration failed', 'error');
      return;
    }

    localStorage.setItem('gtu_token', data.token);
    localStorage.setItem('gtu_user', JSON.stringify(data.user));
    showMsg('Account created! Redirecting...', 'success');
    setTimeout(() => { window.location.href = '/dashboard.html'; }, 800);

  } catch (err) {
    showMsg('Cannot connect to server. Make sure backend is running on port 3000.', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="ti ti-user-plus"></i> Create Account';
  }
}
