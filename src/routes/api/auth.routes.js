/**
 * API Authentication Routes (RESTful JSON)
 * Matches the Whiteboard Token flow:
 * Client -> username/password -> Server -> response + token
 * Client -> req + token -> Server -> response
 */

'use strict';

const express = require('express');
const router = express.Router();
const AuthController = require('../../controllers/auth.controller');
const DashboardController = require('../../controllers/dashboard.controller');
const { authenticateToken } = require('../../middleware/auth.middleware');
const asyncHandler = require('../async-handler');

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Yeni Kullanıcı Kaydı (API)
 *     description: İstemcinin gönderdiği kayıt verilerini doğrular, parolayı hash'ler ve Bearer token üretip döner.
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - password
 *             properties:
 *               name:
 *                 type: string
 *                 example: Berat Çelik
 *               email:
 *                 type: string
 *                 format: email
 *                 example: berat@alumni.edu
 *               password:
 *                 type: string
 *                 format: password
 *                 example: securePassword123
 *               confirmPassword:
 *                 type: string
 *                 example: securePassword123
 *               role:
 *                 type: string
 *                 enum: [Alumni, Faculty, Student, Admin]
 *                 example: Alumni
 *               department:
 *                 type: string
 *                 example: Bilgisayar Mühendisliği
 *               graduationYear:
 *                 type: integer
 *                 example: 2024
 *     responses:
 *       201:
 *         description: Kullanıcı başarıyla oluşturuldu ve Bearer token üretildi.
 *       400:
 *         description: Geçersiz parametreler veya şifre uzunluğu yetersiz.
 *       409:
 *         description: E-posta adresi zaten kullanımda.
 */
router.post('/register', asyncHandler(AuthController.apiRegister));

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Kullanıcı Girişi ve Token Alma (API)
 *     description: E-posta/kullanıcı adı ve şifre ile kimlik doğrulaması yapar. Başarılıysa Bearer Token döner.
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 example: berat@alumni.edu
 *               password:
 *                 type: string
 *                 example: password123
 *     responses:
 *       200:
 *         description: Kimlik doğrulandı, Bearer token döndürüldü.
 *       400:
 *         description: Eksik parametreler.
 *       401:
 *         description: Hatalı e-posta veya şifre.
 */
router.post('/login', asyncHandler(AuthController.apiLogin));

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Kullanıcı Çıkışı (API)
 *     description: İstemci oturum belirtecini ve çerezini temizler.
 *     tags: [Authentication]
 *     responses:
 *       200:
 *         description: Başarıyla çıkış yapıldı.
 */
router.post('/logout', asyncHandler(AuthController.apiLogout));

/**
 * @swagger
 * /api/auth/forgot-password:
 *   post:
 *     summary: Şifre Sıfırlama Talebi (API)
 *     description: Kayıtlı e-posta adresine Mailtrap üzerinden tek kullanımlık şifre sıfırlama bağlantısı gönderir.
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: berat@alumni.edu
 *     responses:
 *       200:
 *         description: Sıfırlama talebi işlendi.
 *       400:
 *         description: Geçersiz e-posta adresi.
 */
router.post('/forgot-password', asyncHandler(AuthController.apiForgotPassword));

/**
 * @swagger
 * /api/auth/reset-password:
 *   post:
 *     summary: Şifre Sıfırlama (API)
 *     description: E-posta ile gönderilen token ve yeni şifre ile parolayı günceller.
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - newPassword
 *             properties:
 *               token:
 *                 type: string
 *               newPassword:
 *                 type: string
 *                 format: password
 *               confirmPassword:
 *                 type: string
 *                 format: password
 *     responses:
 *       200:
 *         description: Şifre güncellendi ve onay e-postası gönderildi.
 *       400:
 *         description: Geçersiz veya süresi dolmuş token / geçersiz şifre.
 */
router.post('/reset-password', asyncHandler(AuthController.apiResetPassword));

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Token ile Mevcut Kullanıcı Bilgisini Getir
 *     description: "Gönderilen 'Authorization: Bearer <token>' başlığını doğrular ve kullanıcı kimliğini döner."
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Token geçerli, kullanıcı bilgisi döndürüldü.
 *       401:
 *         description: Geçersiz veya eksik token.
 */
router.get('/me', authenticateToken, asyncHandler(AuthController.apiMe));

/**
 * @swagger
 * /api/auth/dashboard:
 *   get:
 *     summary: Rol Özelinde Kullanıcı Gösterge Paneli Verisi
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Kullanıcı gösterge paneli verileri.
 */
router.get('/dashboard', authenticateToken, asyncHandler(DashboardController.apiDashboard));

module.exports = router;
