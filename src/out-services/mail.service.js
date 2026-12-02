/**
 * Mail Out Service (External / Outbound Services Layer)
 *
 * Resmi `mailtrap` SDK (`MailtrapClient`) üzerinden giden e-posta iletişimlerini yönetir.
 * Ortam değişkeni (.env: MAILTRAP_TOKEN) tanımlı değilse uygulama akışını kesintiye
 * uğratmadan simülasyon/log modunda çalışır.
 */

'use strict';

const { MailtrapClient } = require('mailtrap');

let cachedClient = null;
let cachedSignature = null;
let sendQueue = Promise.resolve();
let lastSentAt = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const enqueueSend = (task) => {
  const run = sendQueue.then(async () => {
    const { sandboxId } = getMailConfig();
    if (sandboxId) {
      const waitMs = Math.max(0, 1100 - (Date.now() - lastSentAt));
      if (waitMs > 0) await sleep(waitMs);
    }
    const result = await task();
    lastSentAt = Date.now();
    return result;
  });
  sendQueue = run.catch(() => {});
  return run;
};

/**
 * Ortam değişkenlerinden güncel Mailtrap yapılandırmasını okur.
 * @returns {object}
 */
const getMailConfig = () => {
  const token = (process.env.MAILTRAP_TOKEN || '').trim();
  const senderEmail = (process.env.MAILTRAP_SENDER_EMAIL || 'hello@demomailtrap.co').trim();
  const senderName = (process.env.MAILTRAP_SENDER_NAME || 'Alumni Portal').trim();
  const sandboxIdRaw = (process.env.MAILTRAP_SANDBOX_ID || process.env.MAILTRAP_TEST_INBOX_ID || '').trim();
  const sandboxId = sandboxIdRaw ? Number(sandboxIdRaw) : undefined;

  return { token, senderEmail, senderName, sandboxId };
};

/**
 * Mailtrap API belirtecinin yapılandırılıp yapılandırılmadığını kontrol eder.
 * @returns {boolean}
 */
const isConfigured = () => {
  const { token } = getMailConfig();
  return Boolean(token && token !== '<YOUR_API_TOKEN>');
};

/**
 * Yapılandırma değiştiğinde MailtrapClient örneğini yenileyerek döner.
 * @returns {MailtrapClient|null}
 */
const getClient = () => {
  if (!isConfigured()) return null;

  const { token, sandboxId } = getMailConfig();
  const sandbox = Boolean(sandboxId);
  const signature = `${token}:${sandbox}:${sandboxId || ''}`;

  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = new MailtrapClient({
      token,
      ...(sandbox ? { sandboxId, sandbox: true } : {}),
    });
    cachedSignature = signature;
  }

  return cachedClient;
};

/**
 * HTML e-posta gövdesi için basit karakter kaçışı uygular.
 * @param {*} value
 * @returns {string}
 */
const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/**
 * Tüm sistem e-postaları için ortak Steep tasarım temalı HTML çerçevesi üretir.
 * @param {object} options
 * @param {string} options.title
 * @param {string} options.bodyHtml
 * @returns {string}
 */
const wrapEmailHtml = ({ title, bodyHtml }) => `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f4f4f2; padding:32px 16px; color:#141413;">
    <div style="max-width:580px; margin:0 auto; background:#ffffff; border:1px solid #e2e2de; border-radius:10px; overflow:hidden;">
      <div style="background:#141413; color:#ffffff; padding:20px 28px;">
        <div style="font-size:12px; letter-spacing:0.08em; text-transform:uppercase; color:#f2a679;">Alumni Portal</div>
        <h1 style="margin:6px 0 0; font-size:20px; font-weight:600;">${escapeHtml(title)}</h1>
      </div>
      <div style="padding:28px; line-height:1.6; font-size:15px; color:#2b2b29;">
        ${bodyHtml}
      </div>
      <div style="padding:16px 28px; background:#fafaf8; border-top:1px solid #ecece8; font-size:12px; color:#6b6b66;">
        Bu e-posta Alumni Portal Mail Out Service (Mailtrap) tarafından otomatik olarak oluşturulmuştur.
      </div>
    </div>
  </div>
`;

/**
 * Mailtrap yapılandırma durumunu kontrol eder.
 * @returns {Promise<{success: boolean, configured: boolean, mode: string, error?: string}>}
 */
const verifyConnection = async () => {
  if (!isConfigured()) {
    return {
      success: false,
      configured: false,
      mode: 'MailtrapClient API',
      error: 'MAILTRAP_TOKEN (.env) henüz tanımlanmamış.',
    };
  }

  return {
    success: true,
    configured: true,
    mode: getMailConfig().sandboxId ? 'MailtrapClient Sandbox API' : 'MailtrapClient Email Sending API',
  };
};

/**
 * MailtrapClient kullanarak e-posta gönderir.
 * @param {object} options
 * @param {string} options.to
 * @param {string} options.subject
 * @param {string} options.text
 * @param {string} [options.html]
 * @param {string} [options.category]
 * @returns {Promise<{success: boolean, simulated: boolean, messageIds?: string[], error?: string}>}
 */
const sendMail = async ({ to, subject, text, html, category = 'Alumni Portal' }) => {
  if (!to || !subject) {
    return { success: false, simulated: false, error: 'Alıcı (to) ve konu (subject) zorunludur.' };
  }

  const config = getMailConfig();
  const client = getClient();

  if (!client) {
    console.info(`[Mail Out Service - Simülasyon] MAILTRAP_TOKEN yok -> Kime: ${to} | Konu: ${subject}`);
    return {
      success: true,
      simulated: true,
      reason: 'MAILTRAP_TOKEN (.env) tanımlanmadığı için simüle edildi.',
    };
  }

  return enqueueSend(async () => {
    const payload = {
      from: {
        email: config.senderEmail,
        name: config.senderName,
      },
      to: [{ email: to }],
      subject,
      text,
      html: html || wrapEmailHtml({ title: subject, bodyHtml: `<p>${escapeHtml(text)}</p>` }),
      category,
    };

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await client.send(payload);
        console.info(`[Mail Out Service - Mailtrap] E-posta gönderildi -> Kime: ${to} | MessageIDs: ${(response.message_ids || []).join(', ')}`);
        return {
          success: true,
          simulated: false,
          messageIds: response.message_ids || [],
        };
      } catch (err) {
        const isRateLimit = Boolean(err.message && err.message.includes('Too many emails per second'));
        if (isRateLimit && attempt === 0) {
          await sleep(1500);
          continue;
        }
        console.error(`[Mail Out Service - Hata] Kime: ${to} | Konu: ${subject} | Hata: ${err.message}`);
        return { success: false, simulated: false, error: err.message };
      }
    }
  });
};

/**
 * Yeni kayıt olan kullanıcıya hoş geldin e-postası gönderir.
 * @param {object} user
 */
const sendWelcomeEmail = async (user) => {
  if (!user || !user.email) return { success: false, simulated: false, error: 'Kullanıcı e-postası eksik.' };

  const subject = 'Alumni Portal’a Hoş Geldiniz!';
  const text = `Merhaba ${user.name},\n\nAlumni Portal hesabınız "${user.role}" rolüyle (${user.department || 'Genel'}) başarıyla oluşturuldu.\nMezunlar, öğrenciler ve akademisyenlerle bağlantı kurmaya hemen başlayabilirsiniz.`;
  const html = wrapEmailHtml({
    title: 'Alumni Portal’a Hoş Geldiniz',
    bodyHtml: `
      <p>Merhaba <strong>${escapeHtml(user.name)}</strong>,</p>
      <p>Alumni Portal hesabınız başarıyla oluşturuldu.</p>
      <ul style="padding-left:18px; margin:16px 0;">
        <li><strong>Rol:</strong> ${escapeHtml(user.role)}</li>
        <li><strong>Bölüm:</strong> ${escapeHtml(user.department || 'Genel')}</li>
      </ul>
      <p>Kariyer ilanlarını inceleyebilir, duyuruları takip edebilir ve mezun ağına katılabilirsiniz.</p>
    `,
  });

  return sendMail({ to: user.email, subject, text, html, category: 'Welcome' });
};

/**
 * Başvuru yapıldığında başvurana (ve varsa ilan sahibine) bilgilendirme e-postası gönderir.
 * @param {object} params
 * @param {object} params.applicant
 * @param {object} params.jobPosting
 * @param {object} [params.owner]
 */
const sendApplicationReceivedEmail = async ({ applicant, jobPosting, owner }) => {
  const results = [];
  const jobTitle = jobPosting ? jobPosting.title : 'İş/Staj İlanı';
  const company = jobPosting ? jobPosting.company : 'Kurum';

  if (applicant && applicant.email) {
    results.push(await sendMail({
      to: applicant.email,
      subject: `Başvurunuz Alındı: ${jobTitle}`,
      text: `Merhaba ${applicant.name},\n\n${company} kurumundaki "${jobTitle}" ilanına yaptığınız başvuru başarıyla alınmıştır.`,
      html: wrapEmailHtml({
        title: 'Başvurunuz Alındı',
        bodyHtml: `
          <p>Merhaba <strong>${escapeHtml(applicant.name)}</strong>,</p>
          <p><strong>${escapeHtml(company)}</strong> bünyesindeki <strong>${escapeHtml(jobTitle)}</strong> ilanına yaptığınız başvuru sisteme kaydedildi.</p>
          <p>Başvuru durumunuz güncellendiğinde e-posta ile bilgilendirileceksiniz.</p>
        `,
      }),
      category: 'Application Received',
    }));
  }

  if (owner && owner.email && (!applicant || owner.email !== applicant.email)) {
    results.push(await sendMail({
      to: owner.email,
      subject: `Yeni Başvuru: ${jobTitle}`,
      text: `Merhaba ${owner.name},\n\n"${jobTitle}" ilanınıza ${applicant ? applicant.name : 'bir aday'} tarafından yeni bir başvuru yapıldı.`,
      html: wrapEmailHtml({
        title: 'İlanınıza Yeni Başvuru Var',
        bodyHtml: `
          <p>Merhaba <strong>${escapeHtml(owner.name)}</strong>,</p>
          <p><strong>${escapeHtml(jobTitle)}</strong> ilanınıza <strong>${escapeHtml(applicant ? applicant.name : 'Bir aday')}</strong> tarafından yeni bir başvuru yapıldı.</p>
        `,
      }),
      category: 'Application Notification',
    }));
  }

  return results;
};

/**
 * Başvuru durumu değiştiğinde adaya bildirim e-postası gönderir.
 * @param {object} params
 * @param {object} params.applicant
 * @param {object} params.jobPosting
 * @param {string} params.status
 */
const sendApplicationStatusUpdatedEmail = async ({ applicant, jobPosting, status }) => {
  if (!applicant || !applicant.email) return { success: false, simulated: false, error: 'Aday e-postası eksik.' };

  const jobTitle = jobPosting ? jobPosting.title : 'İş/Staj İlanı';
  const subject = `Başvuru Durumu Güncellendi: ${jobTitle}`;
  const text = `Merhaba ${applicant.name},\n\n"${jobTitle}" ilanına yaptığınız başvurunun durumu "${status}" olarak güncellendi.`;
  const html = wrapEmailHtml({
    title: 'Başvuru Durumu Güncellendi',
    bodyHtml: `
      <p>Merhaba <strong>${escapeHtml(applicant.name)}</strong>,</p>
      <p><strong>${escapeHtml(jobTitle)}</strong> ilanına yaptığınız başvurunun yeni durumu: <strong>${escapeHtml(status)}</strong>.</p>
    `,
  });

  return sendMail({ to: applicant.email, subject, text, html, category: 'Application Status' });
};

/**
 * Yönetici tarafından kullanıcının rolü değiştirildiğinde bildirim gönderir.
 * @param {object} params
 * @param {object} params.user
 * @param {string} params.newRole
 */
const sendRoleChangedEmail = async ({ user, newRole }) => {
  if (!user || !user.email) return { success: false, simulated: false, error: 'Kullanıcı e-postası eksik.' };

  const subject = 'Alumni Portal Rolünüz Güncellendi';
  const text = `Merhaba ${user.name},\n\nAlumni Portal hesabınızdaki sistem rolünüz yönetici tarafından "${newRole}" olarak güncellendi.`;
  const html = wrapEmailHtml({
    title: 'Hesap Rolünüz Güncellendi',
    bodyHtml: `
      <p>Merhaba <strong>${escapeHtml(user.name)}</strong>,</p>
      <p>Hesabınızın sistem rolü yönetici tarafından <strong>${escapeHtml(newRole)}</strong> olarak güncellendi.</p>
    `,
  });

  return sendMail({ to: user.email, subject, text, html, category: 'Role Update' });
};

/**
 * Şifre sıfırlama talebi için doğrulama bağlantısı ve token içeren e-posta gönderir.
 * @param {object} params
 * @param {object} params.user
 * @param {string} params.resetUrl
 * @param {string} params.resetToken
 * @param {number} [params.expiresMinutes=15]
 */
const sendPasswordResetEmail = async ({ user, resetUrl, resetToken, expiresMinutes = 15 }) => {
  if (!user || !user.email) return { success: false, simulated: false, error: 'Kullanıcı e-postası eksik.' };

  const subject = 'Alumni Portal — Şifre Sıfırlama Talebi';
  const text = `Merhaba ${user.name},\n\nHesabınız için şifre sıfırlama talebinde bulundunuz.\nAşağıdaki bağlantıyı kullanarak ${expiresMinutes} dakika içinde yeni şifrenizi belirleyebilirsiniz:\n${resetUrl}\n\nSıfırlama Token'ı: ${resetToken}\n\nBu talebi siz oluşturmadıysanız bu e-postayı dikkate almayın.`;
  const html = wrapEmailHtml({
    title: 'Şifre Sıfırlama Talebi',
    bodyHtml: `
      <p>Merhaba <strong>${escapeHtml(user.name)}</strong>,</p>
      <p>Alumni Portal hesabınız için bir şifre sıfırlama talebi aldık. Bu bağlantı <strong>${expiresMinutes} dakika</strong> boyunca geçerlidir.</p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(resetUrl)}" style="display:inline-block; background:#141413; color:#ffffff; text-decoration:none; padding:12px 22px; border-radius:999px; font-weight:500;">
          Şifremi Sıfırla
        </a>
      </p>
      <p style="font-size:13px; color:#6b6b66;">Buton çalışmazsa şu bağlantıyı tarayıcınıza yapıştırın:<br>
        <code style="word-break:break-all; color:#141413;">${escapeHtml(resetUrl)}</code>
      </p>
      <p style="font-size:13px; color:#6b6b66;">Bu işlemi siz başlatmadıysanız herhangi bir işlem yapmanıza gerek yoktur.</p>
    `,
  });

  return sendMail({ to: user.email, subject, text, html, category: 'Password Reset' });
};

/**
 * Şifre başarıyla sıfırlandığında kullanıcıya güvenlik bilgilendirme e-postası gönderir.
 * @param {object} user
 */
const sendPasswordResetSuccessEmail = async (user) => {
  if (!user || !user.email) return { success: false, simulated: false, error: 'Kullanıcı e-postası eksik.' };

  const subject = 'Alumni Portal — Şifreniz Güncellendi';
  const text = `Merhaba ${user.name},\n\nAlumni Portal hesabınızın şifresi başarıyla güncellendi. Bu işlemi siz yapmadıysanız lütfen yöneticinizle iletişime geçin.`;
  const html = wrapEmailHtml({
    title: 'Şifreniz Başarıyla Güncellendi',
    bodyHtml: `
      <p>Merhaba <strong>${escapeHtml(user.name)}</strong>,</p>
      <p>Alumni Portal hesabınızın şifresi az önce başarıyla sıfırlandı ve güncellendi.</p>
      <p style="font-size:13px; color:#6b6b66;">Bu işlemi siz gerçekleştirmediyseniz lütfen en kısa sürede sistem yöneticisiyle iletişime geçin.</p>
    `,
  });

  return sendMail({ to: user.email, subject, text, html, category: 'Password Changed' });
};

module.exports = {
  getMailConfig,
  isConfigured,
  verifyConnection,
  sendMail,
  sendWelcomeEmail,
  sendApplicationReceivedEmail,
  sendApplicationStatusUpdatedEmail,
  sendRoleChangedEmail,
  sendPasswordResetEmail,
  sendPasswordResetSuccessEmail,
};
