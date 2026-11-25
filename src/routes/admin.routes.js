/**
 * Admin Panel Routes
 * Strictly guarded by requireRole('Admin')
 */

'use strict';

const express = require('express');
const router = express.Router();
const AdminController = require('../controllers/admin.controller');
const { requireRole } = require('../middleware/auth.middleware');
const asyncHandler = require('./async-handler');

// Tüm /admin rotaları yalnızca Admin rolüne açıktır
router.use(requireRole('Admin'));

/**
 * @swagger
 * /admin:
 *   get:
 *     summary: Yönetici Paneli Arayüzü
 *     description: Sistem istatistiklerini ve kullanıcı/ilan/duyuru yönetim araçlarını sunar.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Yönetici paneli HTML sayfası.
 *       403:
 *         description: Yetkisiz erişim (Yalnızca Admin).
 */
router.get('/', asyncHandler(AdminController.getDashboard));

/**
 * Kullanıcı Rolünü Güncelle
 */
router.post('/users/:id/role', asyncHandler(AdminController.updateUserRole));

/**
 * Kullanıcı Sil
 */
router.post('/users/:id/delete', asyncHandler(AdminController.deleteUser));

/**
 * Duyuru Sil
 */
router.post('/announcements/:id/delete', asyncHandler(AdminController.deleteAnnouncement));

/**
 * İlan Durumunu Değiştir (Active / Closed)
 */
router.post('/job-postings/:id/status', asyncHandler(AdminController.toggleJobStatus));

/**
 * İlan Sil
 */
router.post('/job-postings/:id/delete', asyncHandler(AdminController.deleteJobPosting));

module.exports = router;
