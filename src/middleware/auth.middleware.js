/**
 * Authentication & Authorization Middleware
 * Verifies Bearer tokens and cookies, extracts user identity, and enforces Role-Based Access Control (RBAC).
 */

'use strict';

const { verifyToken } = require('../utils/token');

/**
 * Request içerisinden token'ı ayıklar (Authorization Header veya Cookie)
 * @param {import('express').Request} req
 * @returns {string|null}
 */
function extractToken(req) {
  // 1. Authorization: Bearer <token>
  const authHeader = req.headers['authorization'] || req.headers['x-access-token'];
  if (authHeader) {
    return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();
  }

  // 2. Cookie: token=<token>
  if (req.headers.cookie) {
    const cookies = req.headers.cookie.split(';');
    for (const c of cookies) {
      const [key, val] = c.trim().split('=');
      if (key === 'token' && val) return decodeURIComponent(val);
    }
  }

  return null;
}

/**
 * Global Context Middleware:
 * İstekte token varsa kullanıcıyı çözer, `req.user` ve EJS view'ları için `res.locals.currentUser` alanına iliştirir.
 * Token yoksa veya geçersizse akışı kesmez, misafir (guest) olarak devam ettirir.
 */
function attachUser(req, res, next) {
  const token = extractToken(req);
  if (token) {
    const decoded = verifyToken(token);
    if (decoded) {
      req.user = decoded;
      res.locals.currentUser = decoded;
      return next();
    }
  }

  req.user = null;
  res.locals.currentUser = null;
  next();
}

const isApiRequest = (req) => {
  const url = req.originalUrl || req.url || '';
  return url.startsWith('/api') || (req.headers.accept && req.headers.accept.includes('application/json'));
};

/**
 * Zorunlu Kimlik Doğrulama Middleware'i:
 * Kullanıcı oturum açmamışsa API için 401 JSON, Web için /login yönlendirmesi yapar.
 */
function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    if (isApiRequest(req)) {
      return res.status(401).json({
        success: false,
        status: 401,
        error: 'Yetkilendirme gerekli. Lütfen giriş yapın.'
      });
    }
    return res.redirect('/login?message=Bu sayfayı görüntülemek için lütfen giriş yapın.');
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    if (isApiRequest(req)) {
      return res.status(401).json({
        success: false,
        status: 401,
        error: 'Geçersiz veya süresi dolmuş oturum belirteci.'
      });
    }
    return res.redirect('/login?message=Oturum süreniz doldu. Lütfen tekrar giriş yapın.');
  }

  req.user = decoded;
  res.locals.currentUser = decoded;
  next();
}

/**
 * Doğrudan API uç noktaları için Bearer Token doğrulama middleware'i
 */
function authenticateToken(req, res, next) {
  return requireAuth(req, res, next);
}

/**
 * Rol Tabanlı Yetkilendirme Guard'ı (Role-Based Access Control - RBAC)
 * @param {...string} allowedRoles - İzin verilen roller ('Admin', 'Faculty', 'Alumni', 'Student')
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      if (isApiRequest(req)) {
        return res.status(401).json({
          success: false,
          status: 401,
          error: 'Yetkilendirme gerekli. Lütfen giriş yapın.'
        });
      }
      return res.redirect('/login?message=Lütfen önce giriş yapın.');
    }

    if (!allowedRoles.includes(req.user.role)) {
      if (isApiRequest(req)) {
        return res.status(403).json({
          success: false,
          status: 403,
          error: `Bu işlem için yetkiniz bulunmamaktadır. Gerekli rol(ler): ${allowedRoles.join(', ')}. Mevcut rolünüz: ${req.user.role}`
        });
      }
      return res.status(403).render('404', {
        reason: `Bu sayfaya erişim yetkiniz bulunmuyor (Gerekli rol: ${allowedRoles.join(', ')}, Mevcut rolünüz: ${req.user.role}).`,
        requestedUrl: req.originalUrl || req.url
      });
    }

    next();
  };
}

module.exports = {
  extractToken,
  attachUser,
  requireAuth,
  authenticateToken,
  requireRole
};
