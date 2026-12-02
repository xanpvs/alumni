'use strict';

const express = require('express');
const router = express.Router();
const asyncHandler = require('../async-handler');
const { requireAuth } = require('../../middleware/auth.middleware');
const AssistantController = require('../../controllers/assistant.controller');

/**
 * @swagger
 * /api/assistant/chat:
 *   post:
 *     summary: Kariyer asistanına mesaj gönder
 *     description: Oturum açmış kullanıcılar için Gemini API tabanlı kariyer, iş arama, CV ve mülakat asistanı. Ücretsiz Gemini katmanında prompt ve yanıtlar Google tarafından ürün iyileştirme amacıyla kullanılabilir; hassas kişisel veri göndermeyin. Sohbet geçmişi uygulamada saklanmaz.
 *     tags: [AI Assistant]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [messages]
 *             properties:
 *               messages:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 12
 *                 items:
 *                   type: object
 *                   required: [role, content]
 *                   properties:
 *                     role:
 *                       type: string
 *                       enum: [user, assistant]
 *                     content:
 *                       type: string
 *               jobPostingId:
 *                 type: integer
 *                 description: İsteğe bağlı portal ilanı bağlamı
 *           example:
 *             messages:
 *               - role: user
 *                 content: Backend geliştirici mülakatına nasıl hazırlanmalıyım?
 *     responses:
 *       200:
 *         description: Asistan yanıtı
 *       400:
 *         description: Geçersiz istek
 *       401:
 *         description: Giriş gerekli
 *       429:
 *         description: İstek veya ücretsiz servis limiti aşıldı
 *       503:
 *         description: Gemini API anahtarı yapılandırılmamış
 */
router.post('/chat', requireAuth, asyncHandler(AssistantController.chat));

module.exports = router;
