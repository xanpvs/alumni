/**
 * Shared MySQL / TiDB Cloud connection configuration builder.
 *
 * Automatically enables TLS (required by TiDB Cloud Serverless on port 4000)
 * when DB_SSL=true, DB_PORT=4000, or DB_HOST ends with .tidbcloud.com.
 */
'use strict';

function shouldEnableSsl(host, port) {
  const flag = (process.env.DB_SSL || '').trim().toLowerCase();
  if (flag === 'true' || flag === '1') return true;
  if (flag === 'false' || flag === '0') return false;
  return String(host).endsWith('.tidbcloud.com') || Number(port) === 4000;
}

function getDbConfig(overrides = {}) {
  const host = process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.DB_PORT, 10) || 3306;

  const config = {
    host,
    port,
    user: process.env.DB_USER || 'alumni_user',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'alumni_portal',
  };

  if (shouldEnableSsl(host, port)) {
    config.ssl = {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
    };
  }

  return { ...config, ...overrides };
}

module.exports = { getDbConfig, shouldEnableSsl };
