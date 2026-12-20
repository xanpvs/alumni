/**
 * Migration Runner
 *
 * migrations/ klasöründeki SQL dosyalarını sıra numarasına göre çalıştırır.
 * Hangi migration'ların daha önce uygulandığını takip etmek için
 * veritabanında bir `_migrations` tablosu tutar.
 *
 * Kullanım:
 *   node src/db/migrate.js
 *   npm run migrate
 *
 * Gereksinimler:
 *   - MySQL çalışıyor ve .env'deki DB_* değişkenleri dolu olmalı
 *   - npm install (mysql2 bağımlılığı)
 *
 * Migration dosyası adlandırma kuralı:
 *   migrations/<NNN>_<açıklama>.sql   (örn. 001_create_users.sql)
 */

'use strict';

require('dotenv').config();

const fs   = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { getDbConfig } = require('./config');

const MIGRATIONS_DIR = path.join(__dirname, '../../migrations');

async function openDatabaseConnection(dbConfig) {
  try {
    return await mysql.createConnection(dbConfig);
  } catch (err) {
    if (err.code !== 'ER_BAD_DB_ERROR' || !dbConfig.database) throw err;
    if (!/^[a-zA-Z0-9_]+$/.test(dbConfig.database)) {
      throw new Error(`Geçersiz veritabanı adı: ${dbConfig.database}`);
    }

    const { database, ...serverConfig } = dbConfig;
    const bootstrapConn = await mysql.createConnection(serverConfig);
    try {
      await bootstrapConn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\``);
      console.log(`✔ Created missing database: ${database}`);
    } finally {
      await bootstrapConn.end();
    }
    return mysql.createConnection(dbConfig);
  }
}

// ─── Migration tablosunu oluştur (yoksa) ─────────────────────────────────────

async function ensureMigrationsTable(conn) {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      filename   VARCHAR(255) NOT NULL UNIQUE,
      applied_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

// ─── Daha önce çalıştırılan migration'ları getir ─────────────────────────────

async function getApplied(conn) {
  const [rows] = await conn.execute('SELECT filename FROM _migrations ORDER BY filename');
  return new Set(rows.map(r => r.filename));
}

// ─── Tek bir SQL dosyasını çalıştır ──────────────────────────────────────────

async function runMigration(conn, filename) {
  const filepath = path.join(MIGRATIONS_DIR, filename);
  const sql = fs.readFileSync(filepath, 'utf8');

  console.log(`  → Applying: ${filename}`);
  await conn.query(sql);
  await conn.execute(
    'INSERT INTO _migrations (filename) VALUES (?)',
    [filename]
  );
  console.log(`  ✔ Done:     ${filename}`);
}

// ─── Ana runner ──────────────────────────────────────────────────────────────

async function runMigrations() {
  const dbConfig = getDbConfig({ multipleStatements: true });
  let conn;

  try {
    conn = await openDatabaseConnection(dbConfig);
    console.log('✔ Connected to DB:', dbConfig.host, dbConfig.database);

    await ensureMigrationsTable(conn);

    // SQL dosyalarını sırala (001_, 002_, ...)
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter(f => f.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      console.log('ℹ No migration files found in', MIGRATIONS_DIR);
      return { applied: 0, total: 0 };
    }

    const applied = await getApplied(conn);
    const pending = files.filter(f => !applied.has(f));

    if (pending.length === 0) {
      console.log('✔ All migrations are already applied. Nothing to do.');
      return { applied: 0, total: files.length };
    }

    console.log(`\nRunning ${pending.length} pending migration(s)...\n`);
    for (const file of pending) {
      await runMigration(conn, file);
    }
    console.log('\n✔ Migration complete.');
    return { applied: pending.length, total: files.length };
  } finally {
    if (conn) await conn.end();
  }
}

if (require.main === module) {
  runMigrations().catch((err) => {
    console.error('\n✖ Migration failed:', err.message);
    process.exit(1);
  });
}

module.exports = { runMigrations };
