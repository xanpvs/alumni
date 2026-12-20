/**
 * Database Connection Pool
 *
 * MySQL bağlantı havuzu — mysql2/promise kullanır.
 * CRUD store'larının kullandığı MySQL bağlantı havuzu.
 *
 * Ortam değişkenleri (.env):
 *   DB_HOST     — MySQL sunucu adresi  (varsayılan: localhost)
 *   DB_PORT     — MySQL portu          (varsayılan: 3306)
 *   DB_USER     — Kullanıcı adı        (varsayılan: alumni_user)
 *   DB_PASSWORD — Parola               (varsayılan: '')
 *   DB_NAME     — Veritabanı adı       (varsayılan: alumni_portal)
 */

const mysql = require('mysql2/promise');
const { getDbConfig } = require('./config');

const pool = mysql.createPool(getDbConfig({
  waitForConnections: true,
  connectionLimit:    parseInt(process.env.DB_CONNECTION_LIMIT, 10) || 10,
  queueLimit:         0,
  enableKeepAlive:    true,
  keepAliveInitialDelay: 10000,
}));

module.exports = pool;
