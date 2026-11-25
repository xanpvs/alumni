'use strict';

const logger = require('./logger.middleware');
const guardian404 = require('./guardian404.middleware');
const guardian5xx = require('./guardian5xx.middleware');
const {
  extractToken,
  attachUser,
  requireAuth,
  authenticateToken,
  requireRole,
} = require('./auth.middleware');

module.exports = {
  logger,
  guardian404,
  guardian5xx,
  extractToken,
  attachUser,
  requireAuth,
  authenticateToken,
  requireRole,
};
