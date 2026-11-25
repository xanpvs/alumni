/**
 * Auth Controller
 * Handles user registration and authentication for both Web UI and REST API.
 */

'use strict';

const { UserStore, VALID_ROLES, isValidEmail } = require('../models/user.model');
const { generateToken } = require('../utils/token');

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
  const { name, email, password, confirmPassword, role, department, graduationYear } = req.body || {};

  // Form doğrulama
  if (!name || !name.trim()) {
    return res.status(400).render('register', {
      title: 'Kayıt Ol | Alumni Portal',
      roles: ROLE_OPTIONS,
      form: req.body || {},
      error: 'Lütfen adınızı ve soyadınızı girin.',
      success: null
    });
  }

  if (!email || !email.trim() || !isValidEmail(email.trim().toLowerCase())) {
    return res.status(400).render('register', {
      title: 'Kayıt Ol | Alumni Portal',
      roles: ROLE_OPTIONS,
      form: req.body || {},
      error: 'Lütfen geçerli bir e-posta adresi girin.',
      success: null
    });
  }

  if (!password || password.length < 6) {
    return res.status(400).render('register', {
      title: 'Kayıt Ol | Alumni Portal',
      roles: ROLE_OPTIONS,
      form: req.body || {},
      error: 'Şifre en az 6 karakter uzunluğunda olmalıdır.',
      success: null
    });
  }

  if (password !== confirmPassword) {
    return res.status(400).render('register', {
      title: 'Kayıt Ol | Alumni Portal',
      roles: ROLE_OPTIONS,
      form: req.body || {},
      error: 'Girdiğiniz şifreler birbiriyle eşleşmiyor.',
      success: null
    });
  }

  const selectedRole = role && VALID_ROLES.includes(role) ? role : 'Alumni';

  const result = await UserStore.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: selectedRole,
    department: department ? department.trim() : 'Genel',
    graduationYear: graduationYear ? Number(graduationYear) : null,
    password
  });

  if (!result.success) {
    const status = result.error.includes('zaten kayıtlı') ? 409 : 400;
    return res.status(status).render('register', {
      title: 'Kayıt Ol | Alumni Portal',
      roles: ROLE_OPTIONS,
      form: req.body || {},
      error: result.error,
      success: null
    });
  }

  // Başarılı kayıt durumunda token oluştur
  const token = generateToken({
    userId: result.user.id,
    email: result.user.email,
    role: result.user.role,
    name: result.user.name
  });

  return res.status(201).render('register', {
    title: 'Kayıt Başarılı | Alumni Portal',
    roles: ROLE_OPTIONS,
    form: {},
    error: null,
    success: {
      message: `Tebrikler ${result.user.name}! Kaydınız başarıyla tamamlandı.`,
      user: result.user,
      token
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
  if (!email || !password) {
    return res.status(400).render('login', {
      title: 'Giriş Yap | Alumni Portal',
      form: { email },
      error: 'E-posta ve şifre zorunludur.',
      message: null,
      success: null
    });
  }

  const result = await UserStore.verifyCredentials(email, password);
  if (!result.success) {
    return res.status(401).render('login', {
      title: 'Giriş Yap | Alumni Portal',
      form: { email },
      error: result.error,
      message: null,
      success: null
    });
  }

  // Token'ı hem HttpOnly Cookie hem de yanıt olarak sun
  res.setHeader('Set-Cookie', `token=${result.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`);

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
  res.setHeader('Set-Cookie', 'token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  if (req.xhr || req.headers.accept?.includes('application/json')) {
    return res.status(200).json({ success: true, message: 'Başarıyla çıkış yapıldı.' });
  }
  return res.redirect('/login?loggedOut=1');
};

// ─── API Uç Noktaları (Whiteboard Token Flow: Client <-> Server) ───────────────

/**
 * POST /api/auth/register
 * JSON tabanlı kullanıcı kaydı
 */
const apiRegister = async (req, res) => {
  const { name, email, password, confirmPassword, role, department, graduationYear } = req.body || {};

  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, error: 'İsim (name) alanı zorunludur.' });
  }

  if (!email || !isValidEmail(String(email).trim().toLowerCase())) {
    return res.status(400).json({ success: false, error: 'Geçerli bir e-posta adresi girin.' });
  }

  if (!password || password.length < 6) {
    return res.status(400).json({ success: false, error: 'Şifre en az 6 karakter olmalıdır.' });
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    return res.status(400).json({ success: false, error: 'Şifre ve şifre onayı eşleşmiyor.' });
  }

  const selectedRole = role && VALID_ROLES.includes(role) ? role : 'Alumni';

  const result = await UserStore.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: selectedRole,
    department: department ? department.trim() : 'Genel',
    graduationYear: graduationYear ? Number(graduationYear) : null,
    password
  });

  if (!result.success) {
    const status = result.error.includes('zaten kayıtlı') ? 409 : 400;
    return res.status(status).json({ success: false, error: result.error });
  }

  const token = generateToken({
    userId: result.user.id,
    email: result.user.email,
    role: result.user.role,
    name: result.user.name
  });

  return res.status(201).json({
    success: true,
    message: 'Kullanıcı başarıyla kaydedildi.',
    token,
    user: result.user.toJSON()
  });
};

/**
 * POST /api/auth/login
 * JSON tabanlı giriş ve token üretimi (Whiteboard: username/password -> response + token)
 */
const apiLogin = async (req, res) => {
  const { email, username, password } = req.body || {};
  const userIdentifier = email || username;

  if (!userIdentifier || !password) {
    return res.status(400).json({
      success: false,
      error: 'E-posta (veya kullanıcı adı) ve şifre zorunludur.'
    });
  }

  const result = await UserStore.verifyCredentials(userIdentifier, password);
  if (!result.success) {
    return res.status(401).json({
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

module.exports = {
  showRegister,
  processRegister,
  showLogin,
  processLogin,
  processLogout,
  apiRegister,
  apiLogin,
  apiLogout,
  apiMe,
  ROLE_OPTIONS
};
