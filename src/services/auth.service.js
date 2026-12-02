/**
 * Auth Service (Service / Business Layer)
 *
 * Web ve REST API kimlik doğrulama iş mantığını tek yerde toplar:
 * doğrulama, kullanıcı kaydı, JWT üretimi ve Mail Out Service tetikleme.
 */

'use strict';

const crypto = require('crypto');
const { UserStore, VALID_ROLES, isValidEmail } = require('../models/user.model');
const { generateToken, verifyToken } = require('../utils/token');
const mailService = require('../out-services/mail.service');

const RESET_TOKEN_TTL_SECONDS = 15 * 60;

/**
 * Tek kullanımlık sıfırlama belirteci için parola özet parmak izi üretir.
 * Şifre değiştiğinde önceki token otomatik olarak geçersiz olur.
 */
const getPasswordFingerprint = (passwordHash) =>
  crypto.createHash('sha256').update(String(passwordHash || '')).digest('hex').slice(0, 12);

/**
 * Yeni kullanıcı kaydı yapar, token üretir ve hoş geldin e-postası gönderir.
 * @param {object} payload
 * @param {object} [options]
 * @param {boolean} [options.requireConfirmPassword=false]
 * @returns {Promise<{success: boolean, status: number, error?: string, user?: object, token?: string, mailResult?: object}>}
 */
const registerUser = async (payload = {}, { requireConfirmPassword = false } = {}) => {
  const { name, email, password, confirmPassword, role, department, graduationYear } = payload;

  if (!name || !String(name).trim()) {
    return { success: false, status: 400, error: 'Lütfen adınızı ve soyadınızı girin.' };
  }

  const normalizedEmail = email ? String(email).trim().toLowerCase() : '';
  if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
    return { success: false, status: 400, error: 'Lütfen geçerli bir e-posta adresi girin.' };
  }

  if (!password || String(password).length < 6) {
    return { success: false, status: 400, error: 'Şifre en az 6 karakter uzunluğunda olmalıdır.' };
  }

  if (requireConfirmPassword || confirmPassword !== undefined) {
    if (password !== confirmPassword) {
      return { success: false, status: 400, error: 'Girdiğiniz şifreler birbiriyle eşleşmiyor.' };
    }
  }

  const selectedRole = role && VALID_ROLES.includes(role) ? role : 'Alumni';

  const result = await UserStore.create({
    name: String(name).trim(),
    email: normalizedEmail,
    role: selectedRole,
    department: department ? String(department).trim() : 'Genel',
    graduationYear: graduationYear ? Number(graduationYear) : null,
    password,
  });

  if (!result.success) {
    const status = result.error.includes('zaten kayıtlı') ? 409 : 400;
    return { success: false, status, error: result.error };
  }

  const token = generateToken({
    userId: result.user.id,
    email: result.user.email,
    role: result.user.role,
    name: result.user.name,
  });

  const mailResult = await mailService.sendWelcomeEmail(result.user);

  return {
    success: true,
    status: 201,
    user: result.user,
    token,
    mailResult,
  };
};

/**
 * Kullanıcı kimlik bilgilerini doğrular ve oturum token'ı döner.
 * @param {object} payload
 * @returns {Promise<{success: boolean, status: number, error?: string, user?: object, token?: string}>}
 */
const loginUser = async ({ email, username, password } = {}) => {
  const identifier = email || username;
  if (!identifier || !password) {
    return {
      success: false,
      status: 400,
      error: 'E-posta (veya kullanıcı adı) ve şifre zorunludur.',
    };
  }

  const result = await UserStore.verifyCredentials(identifier, password);
  if (!result.success) {
    return { success: false, status: 401, error: result.error };
  }

  return {
    success: true,
    status: 200,
    user: result.user,
    token: result.token,
  };
};

/**
 * Şifre sıfırlama token'ını doğrular ve ilgili kullanıcıyı döner.
 * @param {string} token
 */
const verifyResetToken = async (token) => {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: 'Şifre sıfırlama belirteci eksik.' };
  }

  const payload = verifyToken(token);
  if (!payload || payload.purpose !== 'password-reset' || !payload.userId) {
    return { valid: false, error: 'Geçersiz veya süresi dolmuş şifre sıfırlama bağlantısı.' };
  }

  const userRes = await UserStore.getById(Number(payload.userId));
  if (!userRes.success) {
    return { valid: false, error: 'Kullanıcı bulunamadı.' };
  }

  if (getPasswordFingerprint(userRes.user.password) !== payload.fp) {
    return { valid: false, error: 'Bu şifre sıfırlama bağlantısı daha önce kullanılmış veya geçersiz.' };
  }

  return { valid: true, user: userRes.user };
};

/**
 * Şifre sıfırlama e-postası gönderir (Forgot Password).
 * @param {object} params
 * @param {string} params.email
 * @param {string} [params.baseUrl]
 */
const requestPasswordReset = async ({ email, baseUrl } = {}) => {
  const normalizedEmail = email ? String(email).trim().toLowerCase() : '';
  if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
    return { success: false, status: 400, error: 'Lütfen geçerli bir e-posta adresi girin.' };
  }

  const user = await UserStore.findByEmail(normalizedEmail);
  if (!user) {
    return {
      success: true,
      status: 200,
      message: 'Eğer bu e-posta adresi sistemde kayıtlıysa şifre sıfırlama bağlantısı gönderildi.',
      mailResult: { success: true, simulated: false, skipped: true },
    };
  }

  const resetToken = generateToken(
    {
      userId: user.id,
      email: user.email,
      purpose: 'password-reset',
      fp: getPasswordFingerprint(user.password),
    },
    RESET_TOKEN_TTL_SECONDS
  );

  const cleanBase = String(baseUrl || 'http://localhost').replace(/\/$/, '');
  const resetUrl = `${cleanBase}/reset-password?token=${encodeURIComponent(resetToken)}`;

  const mailResult = await mailService.sendPasswordResetEmail({
    user,
    resetUrl,
    resetToken,
    expiresMinutes: 15,
  });

  return {
    success: true,
    status: 200,
    message: 'Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.',
    mailResult,
  };
};

/**
 * Sıfırlama token'ı ile kullanıcının şifresini günceller ve bilgilendirme maili atar.
 * @param {object} params
 * @param {string} params.token
 * @param {string} params.newPassword
 * @param {string} [params.confirmPassword]
 */
const resetPassword = async ({ token, newPassword, confirmPassword } = {}) => {
  const verification = await verifyResetToken(token);
  if (!verification.valid) {
    return { success: false, status: 400, error: verification.error };
  }

  if (!newPassword || String(newPassword).length < 6) {
    return { success: false, status: 400, error: 'Yeni şifre en az 6 karakter uzunluğunda olmalıdır.' };
  }

  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    return { success: false, status: 400, error: 'Girdiğiniz şifreler birbiriyle eşleşmiyor.' };
  }

  const updateRes = await UserStore.patch(verification.user.id, { password: String(newPassword) });
  if (!updateRes.success) {
    return { success: false, status: 400, error: updateRes.error };
  }

  const mailResult = await mailService.sendPasswordResetSuccessEmail(updateRes.user);

  return {
    success: true,
    status: 200,
    message: 'Şifreniz başarıyla güncellendi. Artık yeni şifrenizle giriş yapabilirsiniz.',
    mailResult,
  };
};

module.exports = {
  registerUser,
  loginUser,
  verifyResetToken,
  requestPasswordReset,
  resetPassword,
};
