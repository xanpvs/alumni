'use strict';

const assistantService = require('../out-services/aiAssistant.service');
const jobPostingService = require('../services/jobPosting.service');

const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_TOTAL_LENGTH = 12_000;
const requestsByUser = new Map();
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;
let requestCount = 0;

const validateMessages = (messages) => {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) {
    return `messages, 1-${MAX_MESSAGES} adet mesaj içeren bir dizi olmalıdır.`;
  }

  let totalLength = 0;
  for (const message of messages) {
    if (!message || !['user', 'assistant'].includes(message.role)
      || typeof message.content !== 'string' || !message.content.trim()) {
      return 'Her mesaj user veya assistant rolü ve boş olmayan content içermelidir.';
    }
    if (message.content.length > MAX_MESSAGE_LENGTH) {
      return `Her mesaj en fazla ${MAX_MESSAGE_LENGTH} karakter olabilir.`;
    }
    totalLength += message.content.length;
  }

  if (totalLength > MAX_TOTAL_LENGTH) return `Mesaj geçmişi toplam ${MAX_TOTAL_LENGTH} karakteri aşamaz.`;
  if (messages[messages.length - 1].role !== 'user') return 'Son mesaj user rolünde olmalıdır.';
  return null;
};

const allowRequest = (userId) => {
  const now = Date.now();
  requestCount += 1;
  if (requestCount % 256 === 0) {
    for (const [key, timestamps] of requestsByUser) {
      if (!timestamps.some((time) => now - time < RATE_WINDOW_MS)) requestsByUser.delete(key);
    }
  }
  const recent = (requestsByUser.get(userId) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    requestsByUser.set(userId, recent);
    return false;
  }
  recent.push(now);
  requestsByUser.set(userId, recent);
  return true;
};

const chat = async (req, res) => {
  const validationError = validateMessages(req.body?.messages);
  if (validationError) return res.status(400).json({ success: false, error: validationError });

  if (!allowRequest(req.user?.userId || req.user?.id || 'unknown')) {
    return res.status(429).json({ success: false, error: 'Dakikada en fazla 10 AI isteği gönderebilirsiniz.' });
  }

  let jobContext = '';
  if (req.body.jobPostingId !== undefined) {
    const jobId = Number(req.body.jobPostingId);
    if (!Number.isSafeInteger(jobId) || jobId <= 0) {
      return res.status(400).json({ success: false, error: 'jobPostingId pozitif bir tam sayı olmalıdır.' });
    }
    const result = await jobPostingService.getJobPostingById(jobId);
    if (!result.success || !result.jobPosting) {
      return res.status(404).json({ success: false, error: 'İş ilanı bulunamadı.' });
    }
    const { title, company, location, type, salaryRange, description } = result.jobPosting;
    jobContext = [
      `Başlık: ${title}`,
      `Şirket: ${company}`,
      `Konum: ${location}`,
      `Tür: ${type}`,
      salaryRange ? `Maaş aralığı: ${salaryRange}` : '',
      description ? `Açıklama: ${description.slice(0, 5000)}` : '',
    ].filter(Boolean).join('\n');
  }

  try {
    const result = await assistantService.chat({
      messages: req.body.messages,
      jobContext,
      userId: req.user?.userId || req.user?.id,
    });
    return res.json({ success: true, answer: result.answer, model: result.model });
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 502;
    return res.status(status).json({
      success: false,
      code: error.code || 'AI_PROVIDER_ERROR',
      error: error.message || 'AI isteği tamamlanamadı.',
    });
  }
};

module.exports = { chat };
