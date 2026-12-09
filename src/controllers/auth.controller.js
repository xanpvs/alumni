/**
 * Auth Controller
 * Handles user registration and authentication for both Web UI and REST API.
 */

'use strict';

const authService = require('../services/auth.service');

const ROLE_OPTIONS = [
  { value: 'Alumni', label: 'Mezun (Alumni)', description: 'İş/staj ilanı açabilir, mezunlar ve hocalarla iletişim kurabilir.' },
  { value: 'Faculty', label: 'Akademisyen / Hoca (Faculty)', description: 'Duyuru yayınlayabilir, akademik proje/staj ilanları açabilir.' },
  { value: 'Student', label: 'Öğrenci (Student)', description: 'İlanlara başvurabilir, etkinlik duyurularını ve mentörleri takip edebilir.' }
];

/**
 * GET /register - Kayıt formunu gösterir
 */
const showRegister = (req, res) => {
  res.render('register', {
    title: 'Kayıt Ol | Alumni Portal',
    roles: ROLE_OPTIONS,
    form: {},
    error: null,
    success: null
  });
};

/**
 * POST /register - Web arayüzünden gelen kayıt formunu işler
 */
const processRegister = async (req, res) => {
  const result = await authService.registerUser(req.body || {}, { requireConfirmPassword: true });

  if (!result.success) {
    return res.status(result.status).render('register', {
      title: 'Kayıt Ol | Alumni Portal',
      roles: ROLE_OPTIONS,
      form: req.body || {},
      error: result.error,
      success: null
    });
  }

  return res.status(201).render('register', {
    title: 'Kayıt Başarılı | Alumni Portal',
    roles: ROLE_OPTIONS,
    form: {},
    error: null,
    success: {
      message: `Tebrikler ${result.user.name}! Kaydınız başarıyla tamamlandı.`,
      user: result.user,
      token: result.token,
      mailResult: result.mailResult
    }
  });
};

/**
 * GET /login - Giriş sayfasını gösterir
 */
const showLogin = (req, res) => {
  let message = null;
  if (req.query.loggedOut) {
    message = 'Oturumunuz güvenli bir şekilde kapatıldı.';
  } else if (req.query.message) {
    message = req.query.message;
  }

  res.render('login', {
    title: 'Giriş Yap | Alumni Portal',
    form: {},
    error: null,
    message,
    success: null
  });
};

/**
 * POST /login - Web giriş işlemini yürütür
 */
const processLogin = async (req, res) => {
  const { email, password } = req.body || {};
  const result = await authService.loginUser({ email, password });

  if (!result.success) {
    return res.status(result.status).render('login', {
      title: 'Giriş Yap | Alumni Portal',
      form: { email },
      error: result.error,
      message: null,
      success: null
    });
  }

  // Token'ı hem HttpOnly Cookie hem de yanıt olarak sun
  res.setHeader('Set-Cookie', `token=${result.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${req.secure ? '; Secure' : ''}`);

  return res.status(200).render('login', {
    title: 'Giriş Başarılı | Alumni Portal',
    form: {},
    error: null,
    message: null,
    success: {
      message: `Hoş geldiniz, ${result.user.name}! Başarıyla giriş yaptınız.`,
      user: result.user,
      token: result.token
    }
  });
};

/**
 * GET & POST /logout - Web oturumunu sonlandırır
 */
const processLogout = (req, res) => {
  res.setHeader('Set-Cookie', `token=; Path=/; HttpOnly; SameSite=Lax; Expires=Thu, 01 Jan 1970 00:00:00 GMT${req.secure ? '; Secure' : ''}`);
  if (req.xhr || req.headers.accept?.includes('application/json')) {
    return res.status(200).json({ success: true, message: 'Başarıyla çıkış yapıldı.' });
  }
  return res.redirect('/login?loggedOut=1');
};

const getRequestBaseUrl = (req) => {
  const host = req.get && req.get('host');
  return host ? `${req.protocol || 'http'}://${host}` : 'http://localhost';
};

/**
 * GET /forgot-password - Şifre sıfırlama talebi formunu gösterir
 */
const showForgotPassword = (req, res) => {
  res.render('forgot-password', {
    title: 'Şifremi Unuttum | Alumni Portal',
    form: {},
    error: null,
    success: null
  });
};

/**
 * POST /forgot-password - Şifre sıfırlama bağlantısını Mailtrap ile gönderir
 */
const processForgotPassword = async (req, res) => {
  const { email } = req.body || {};
  const result = await authService.requestPasswordReset({
    email,
    baseUrl: getRequestBaseUrl(req)
  });

  if (!result.success) {
    return res.status(result.status).render('forgot-password', {
      title: 'Şifremi Unuttum | Alumni Portal',
      form: { email },
      error: result.error,
      success: null
    });
  }

  return res.status(200).render('forgot-password', {
    title: 'Şifre Sıfırlama Talebi | Alumni Portal',
    form: {},
    error: null,
    success: {
      message: result.message,
      mailResult: result.mailResult
    }
  });
};

/**
 * GET /reset-password - Token'ı doğrular ve yeni şifre formunu gösterir
 */
const showResetPassword = async (req, res) => {
  const token = req.query.token || '';
  const verification = await authService.verifyResetToken(token);

  return res.render('reset-password', {
    title: 'Şifre Sıfırla | Alumni Portal',
    token,
    tokenValid: verification.valid,
    error: verification.valid ? null : verification.error,
    success: null
  });
};

/**
 * POST /reset-password - Yeni şifreyi kaydeder ve onay maili gönderir
 */
const processResetPassword = async (req, res) => {
  const { token, password, confirmPassword } = req.body || {};
  const result = await authService.resetPassword({
    token,
    newPassword: password,
    confirmPassword
  });

  if (!result.success) {
    return res.status(result.status).render('reset-password', {
      title: 'Şifre Sıfırla | Alumni Portal',
      token: token || '',
      tokenValid: !result.error.includes('bağlantı') && !result.error.includes('belirteci'),
      error: result.error,
      success: null
    });
  }

  return res.status(200).render('reset-password', {
    title: 'Şifre Güncellendi | Alumni Portal',
    token: '',
    tokenValid: false,
    error: null,
    success: {
      message: result.message,
      mailResult: result.mailResult
    }
  });
};

// ─── API Uç Noktaları (Whiteboard Token Flow: Client <-> Server) ───────────────

/**
 * POST /api/auth/register
 * JSON tabanlı kullanıcı kaydı
 */
const apiRegister = async (req, res) => {
  const result = await authService.registerUser(req.body || {});

  if (!result.success) {
    return res.status(result.status).json({ success: false, error: result.error });
  }

  return res.status(201).json({
    success: true,
    message: 'Kullanıcı başarıyla kaydedildi.',
    token: result.token,
    user: result.user.toJSON(),
    mail: result.mailResult
  });
};

/**
 * POST /api/auth/login
 * JSON tabanlı giriş ve token üretimi (Whiteboard: username/password -> response + token)
 */
const apiLogin = async (req, res) => {
  const result = await authService.loginUser(req.body || {});

  if (!result.success) {
    return res.status(result.status).json({
      success: false,
      error: result.error
    });
  }

  res.setHeader('Set-Cookie', `token=${result.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`);

  return res.status(200).json({
    success: true,
    message: 'Giriş başarılı.',
    token: result.token,
    user: result.user.toJSON()
  });
};

/**
 * GET /api/auth/me
 * Mevcut token'ı doğrular ve oturum açmış kullanıcı bilgisini döner (Whiteboard: req + token -> response)
 */
const apiMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user
  });
};

/**
 * POST /api/auth/logout
 * JSON tabanlı çıkış işlemi
 */
const apiLogout = async (req, res) => {
  res.setHeader('Set-Cookie', 'token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  return res.status(200).json({
    success: true,
    message: 'Başarıyla çıkış yapıldı.'
  });
};

/**
 * POST /api/auth/forgot-password
 * Şifre sıfırlama maili gönderir
 */
const apiForgotPassword = async (req, res) => {
  const { email } = req.body || {};
  const result = await authService.requestPasswordReset({
    email,
    baseUrl: getRequestBaseUrl(req)
  });

  if (!result.success) {
    return res.status(result.status).json({ success: false, error: result.error });
  }

  return res.status(200).json({
    success: true,
    message: result.message,
    mail: result.mailResult
  });
};

/**
 * POST /api/auth/reset-password
 * Token ve yeni şifre ile şifreyi sıfırlar
 */
const apiResetPassword = async (req, res) => {
  const { token, password, newPassword, confirmPassword } = req.body || {};
  const result = await authService.resetPassword({
    token,
    newPassword: newPassword !== undefined ? newPassword : password,
    confirmPassword
  });

  if (!result.success) {
    return res.status(result.status).json({ success: false, error: result.error });
  }

  return res.status(200).json({
    success: true,
    message: result.message,
    mail: result.mailResult
  });
};

module.exports = {
  showRegister,
  processRegister,
  showLogin,
  processLogin,
  processLogout,
  showForgotPassword,
  processForgotPassword,
  showResetPassword,
  processResetPassword,
  apiRegister,
  apiLogin,
  apiLogout,
  apiMe,
  apiForgotPassword,
  apiResetPassword,
  ROLE_OPTIONS
};
