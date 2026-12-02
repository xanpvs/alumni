(() => {
  if (document.getElementById('alumni-ai-launcher')) return;

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '/assistant-chat.css';
  document.head.appendChild(stylesheet);

  document.body.insertAdjacentHTML('beforeend', `
    <button id="alumni-ai-launcher" class="alumni-ai-launcher" type="button" aria-expanded="false" aria-controls="alumni-ai-panel">
      <span aria-hidden="true">✦</span><span>AI Asistana Sor</span>
    </button>
    <section id="alumni-ai-panel" class="alumni-ai-panel" role="dialog" aria-label="Alumni Portal AI Asistanı" aria-modal="false" hidden>
      <header class="alumni-ai-header">
        <div class="alumni-ai-mark" aria-hidden="true">✦</div>
        <div class="alumni-ai-heading"><strong>Alumni Asistan</strong><span>Genel sorular · Kariyer · Mentorluk</span></div>
        <button class="alumni-ai-close" type="button" aria-label="Sohbeti kapat">×</button>
      </header>
      <div class="alumni-ai-messages" role="log" aria-live="polite" aria-relevant="additions text">
        <div class="alumni-ai-message alumni-ai-message--assistant">Merhaba! Kariyer, CV, mülakat veya mezun ağı hakkında sorabilirsin. Genel sorulara da yardımcı olurum.</div>
      </div>
      <div class="alumni-ai-prompts" aria-label="Örnek sorular">
        <button type="button">CV'mi nasıl güçlendiririm?</button>
        <button type="button">Bir mülakata nasıl hazırlanırım?</button>
      </div>
      <form class="alumni-ai-form">
        <label class="alumni-ai-sr-only" for="alumni-ai-input">Mesajınız</label>
        <textarea id="alumni-ai-input" rows="2" maxlength="4000" placeholder="Bir şey sorun…" required></textarea>
        <button class="alumni-ai-send" type="submit" aria-label="Mesajı gönder">↑</button>
      </form>
      <p class="alumni-ai-privacy">Ücretsiz AI katmanında mesajlar ürün geliştirmede kullanılabilir. Hassas kişisel bilgi göndermeyin.</p>
      <p class="alumni-ai-status" role="status" hidden></p>
    </section>
  `);

  const launcher = document.querySelector('#alumni-ai-launcher');
  const panel = document.querySelector('#alumni-ai-panel');
  const closeButton = panel.querySelector('.alumni-ai-close');
  const form = panel.querySelector('.alumni-ai-form');
  const input = panel.querySelector('#alumni-ai-input');
  const sendButton = panel.querySelector('.alumni-ai-send');
  const messagesHost = panel.querySelector('.alumni-ai-messages');
  const status = panel.querySelector('.alumni-ai-status');
  const conversation = [];

  const setOpen = (open) => {
    panel.hidden = !open;
    launcher.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  };

  const addMessage = (role, text) => {
    const message = document.createElement('div');
    message.className = `alumni-ai-message alumni-ai-message--${role}`;
    message.textContent = text;
    messagesHost.appendChild(message);
    messagesHost.scrollTop = messagesHost.scrollHeight;
    return message;
  };

  const setStatus = (text, showLogin = false) => {
    status.replaceChildren();
    status.hidden = !text;
    if (text) status.append(document.createTextNode(text));
    if (showLogin) {
      status.append(document.createTextNode(' '));
      const link = document.createElement('a');
      link.href = '/login';
      link.textContent = 'Giriş yap';
      status.append(link);
    }
  };

  const submitMessage = async (text) => {
    const cleanText = text.trim();
    if (!cleanText || sendButton.disabled) return;

    setStatus('Yanıt hazırlanıyor…');
    addMessage('user', cleanText);
    conversation.push({ role: 'user', content: cleanText });
    input.value = '';
    sendButton.disabled = true;

    const jobMatch = window.location.pathname.match(/^\/job-postings\/(\d+)\/?$/);
    const history = conversation.slice(-12).map((message) => ({
      ...message,
      content: message.content.slice(0, 4000),
    }));
    while (history.length > 1 && history.reduce((total, message) => total + message.content.length, 0) > 12_000) {
      history.shift();
    }
    const requestBody = { messages: history };
    if (jobMatch) requestBody.jobPostingId = Number(jobMatch[1]);

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(requestBody),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401) {
          setStatus('Sohbeti kullanmak için hesabına giriş yapmalısın.', true);
        } else if (response.status === 503 && payload.code === 'AI_NOT_CONFIGURED') {
          setStatus('AI servisi henüz etkinleştirilmemiş. Site yöneticisinin Gemini API anahtarı eklemesi gerekiyor.');
        } else {
          setStatus(payload.error || 'Yanıt alınamadı. Lütfen tekrar deneyin.');
        }
        return;
      }
      conversation.push({ role: 'assistant', content: payload.answer });
      addMessage('assistant', payload.answer);
      setStatus('');
    } catch (_error) {
      setStatus('Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.');
    } finally {
      sendButton.disabled = false;
      input.focus();
    }
  };

  launcher.addEventListener('click', () => setOpen(panel.hidden));
  closeButton.addEventListener('click', () => setOpen(false));
  panel.querySelectorAll('.alumni-ai-prompts button').forEach((button) => {
    button.addEventListener('click', () => submitMessage(button.textContent));
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
    if (event.key === 'Escape') setOpen(false);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitMessage(input.value);
  });
})();
