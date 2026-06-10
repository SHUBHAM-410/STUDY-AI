// frontend/js/doubt.js — Feature 8: AI Doubt Solver Chat

let chatHistory = []; // { role: 'user'|'ai', content: '' }

async function sendDoubt() {
  const subjectId = requireSubject();
  if (!subjectId) return;

  const input = document.getElementById('chat-input');
  const question = input.value.trim();
  if (!question) return;

  input.value = '';

  // Add user message to UI
  appendChatMsg('user', question);
  chatHistory.push({ role: 'user', content: question });

  // Show typing indicator
  const typingId = 'typing-' + Date.now();
  appendChatMsg('ai', 'Thinking...', typingId, true);

  try {
    // ⚠️ API CALL — POST /api/ai/doubt
    const data = await API.solveDoubt({
      subjectId,
      question,
      history: chatHistory.slice(-6) // send last 3 exchanges for context
    });

    // Remove typing indicator
    document.getElementById(typingId)?.remove();

    // Add AI response
    appendChatMsg('ai', data.answer);
    chatHistory.push({ role: 'ai', content: data.answer });

    // Hide quick buttons after first real question
    if (chatHistory.length > 2) {
      document.getElementById('quick-questions').style.display = 'none';
    }

  } catch (err) {
    document.getElementById(typingId)?.remove();
    appendChatMsg('ai', `<span style="color:var(--danger)">Sorry, I couldn't process that. ${err.message}</span>`);
  }
}

function appendChatMsg(role, content, id = '', isTyping = false) {
  const box = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  if (id) div.id = id;
  if (isTyping) div.classList.add('typing-indicator');

  const initials = role === 'ai' ? 'AI' : (Auth.getUser()?.name?.charAt(0) || 'U');
  const avatarClass = role === 'ai' ? 'ai-av' : 'user-av';
  const bubbleClass = role === 'ai' ? 'ai-bubble' : 'user-bubble';

  div.innerHTML = `
    <div class="chat-avatar ${avatarClass}">${initials}</div>
    <div class="chat-bubble ${bubbleClass}">${content}</div>
  `;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function quickAsk(question) {
  document.getElementById('chat-input').value = question;
  sendDoubt();
}
