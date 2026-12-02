/**
 * Web Authentication & Registration Routes
 */

'use strict';

const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/auth.controller');
const DashboardController = require('../controllers/dashboard.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const asyncHandler = require('./async-handler');

/**
 * @swagger
 * /register:
 *   get:
 *     summary: Kayıt Ol Arayüzü
 *     description: Yeni kullanıcı kayıt formunu HTML sayfası olarak sunar.
 *     tags: [Authentication]
 *     responses:
 *       200:
 *         description: Kayıt sayfası HTML içeriği.
 */
router.get('/register', asyncHandler(AuthController.showRegister));

/**
 * @swagger
 * /register:
 *   post:
 *     summary: Web Kayıt İşlemi
 *     description: HTML formundan gelen kayıt verilerini doğrular, kullanıcı oluşturur ve token üretir.
 *     tags: [Authentication]
 *     responses:
 *       201:
 *         description: Kullanıcı başarıyla kaydedildi.
 *       400:
 *         description: Doğrulama hatası.
 *       409:
 *         description: E-posta adresi zaten kullanımda.
 */
router.post('/register', asyncHandler(AuthController.processRegister));

/**
 * @swagger
 * /login:
 *   get:
 *     summary: Giriş Yap Arayüzü
 *     description: Oturum açma formunu HTML sayfası olarak sunar.
 *     tags: [Authentication]
 *     responses:
 *       200:
 *         description: Giriş sayfası HTML içeriği.
 */
router.get('/login', asyncHandler(AuthController.showLogin));

/**
 * @swagger
 * /login:
 *   post:
 *     summary: Web Giriş İşlemi
 *     description: Kullanıcı adı/e-posta ve şifreyi doğrular, oturum token'ı döner.
 *     tags: [Authentication]
 *     responses:
 *       200:
 *         description: Giriş başarılı.
 *       401:
 *         description: Geçersiz kimlik bilgileri.
 */
router.post('/login', asyncHandler(AuthController.processLogin));

/**
 * @swagger
 * /logout:
 *   get:
 *     summary: Web Çıkış İşlemi
 *     description: Kullanıcı oturum çerezini temizler ve giriş sayfasına yönlendirir.
 *     tags: [Authentication]
 *     responses:
 *       302:
 *         description: Giriş sayfasına yönlendirir.
 */
router.get('/logout', asyncHandler(AuthController.processLogout));
router.post('/logout', asyncHandler(AuthController.processLogout));

/**
 * @swagger
 * /forgot-password:
 *   get:
 *     summary: Şifremi Unuttum Arayüzü
 *     tags: [Authentication]
 *     responses:
 *       200:
 *         description: Şifre sıfırlama talep formunu sunar.
 */
router.get('/forgot-password', asyncHandler(AuthController.showForgotPassword));
router.post('/forgot-password', asyncHandler(AuthController.processForgotPassword));

/**
 * @swagger
 * /reset-password:
 *   get:
 *     summary: Şifre Sıfırlama Arayüzü
 *     tags: [Authentication]
 *     responses:
 *       200:
 *         description: Yeni şifre belirleme formunu sunar.
 */
router.get('/reset-password', asyncHandler(AuthController.showResetPassword));
router.post('/reset-password', asyncHandler(AuthController.processResetPassword));

/**
 * @swagger
 * /dashboard:
 *   get:
 *     summary: Kullanıcı Çalışma Alanı (Rol Özel Sayfası)
 *     description: Giriş yapmış kullanıcının rolüne (Student, Alumni, Faculty, Admin) göre özelleştirilmiş çalışma alanını sunar.
 *     tags: [Authentication]
 *     responses:
 *       200:
 *         description: Kullanıcı özel çalışma alanı HTML sayfası.
 *       302:
 *         description: Giriş yapılmamışsa /login sayfasına yönlendirir.
 */
router.get('/dashboard', requireAuth, asyncHandler(DashboardController.showDashboard));

module.exports = router;
