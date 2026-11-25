/** User entity, validation, authentication, and MySQL-backed asynchronous CRUD store. */

const crypto = require('crypto');
const pool = require('../db/connection');
const { assertStoreInterface } = require('../db/store.interface');
const { generateToken } = require('../utils/token');

// ─────────────────────────────────────────────
//  Sabitler & Kriptografik Yardımcılar
// ─────────────────────────────────────────────

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Geçerli kullanıcı rolleri */
const VALID_ROLES = ['Alumni', 'Faculty', 'Student', 'Admin'];

/** Alan adından okunabilir etikete eşleme (hata mesajları için) */
const FIELD_LABELS = {
  name: 'İsim (name)',
  email: 'E-posta (email)',
  role: 'Rol (role)',
  department: 'Bölüm (department)',
  password: 'Şifre (password)',
  graduationYear: 'Mezuniyet Yılı (graduationYear)'
};

/**
 * Parolayı güvenli şekilde tuzlar (salt) ve hash'ler.
 * @param {string} password
 * @returns {string} salt:hash formatında metin
 */
const hashPassword = (password) => {
  if (!password || typeof password !== 'string') return null;
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
};

/**
 * Verilen düz metin şifreyi saklanan hash ile doğrular.
 * @param {string} plainPassword
 * @param {string} storedHash
 * @returns {boolean}
 */
const verifyPassword = (plainPassword, storedHash) => {
  if (!plainPassword || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hash] = parts;
  try {
    const keyBuffer = Buffer.from(hash, 'hex');
    const derivedKey = crypto.scryptSync(plainPassword, salt, 64);
    return crypto.timingSafeEqual(keyBuffer, derivedKey);
  } catch (err) {
    return false;
  }
};

// ─────────────────────────────────────────────
//  User Sınıfı (Aggregate Root)
// ─────────────────────────────────────────────

/**
 * Tek bir kullanıcıyı temsil eden veri sınıfı.
 * Yapıcı, gelen ham veriyi temizler ve normalize eder.
 */
class User {
  /**
   * @param {object} data
   * @param {number}  data.id
   * @param {string}  data.name
   * @param {string}  data.email          - Ham e-posta; küçük harfe çevrilir ve trim edilir
   * @param {string}  [data.role]         - Varsayılan: 'Alumni'
   * @param {string}  [data.department]   - Varsayılan: 'Genel'
   * @param {number}  [data.graduationYear]
   * @param {string}  [data.password]     - Hash'lenmiş parola
   * @param {string}  [data.createdAt]    - ISO 8601; belirtilmezse şimdiki zaman
   * @param {string}  [data.updatedAt]    - ISO 8601; opsiyonel
   */
  constructor({ id, name, email, role, department, graduationYear, password, createdAt, updatedAt }) {
    this.id             = id;
    this.name           = String(name).trim();
    this.email          = String(email).trim().toLowerCase();
    this.role           = (role && String(role).trim()) || 'Alumni';
    this.department     = (department && String(department).trim()) || 'Genel';
    this.graduationYear = graduationYear ? Number(graduationYear) : null;
    this.password       = password || null;
    this.createdAt      = createdAt || new Date().toISOString();
    if (updatedAt !== undefined) this.updatedAt = updatedAt;
  }

  /**
   * Kullanıcının şifresini doğrular.
   * @param {string} plainPassword
   * @returns {boolean}
   */
  checkPassword(plainPassword) {
    return verifyPassword(plainPassword, this.password);
  }

  /**
   * Kullanıcıyı düz nesne olarak döner (JSON serileştirme için).
   * Parola hash'i güvenlik gerekçesiyle ASLA döndürülmez.
   * @returns {object}
   */
  toJSON() {
    const obj = {
      id:             this.id,
      name:           this.name,
      email:          this.email,
      role:           this.role,
      department:     this.department,
      graduationYear: this.graduationYear,
      createdAt:      this.createdAt
    };
    if (this.updatedAt) obj.updatedAt = this.updatedAt;
    return obj;
  }
}

// ─────────────────────────────────────────────
//  Doğrulama (Validation) Yardımcıları
// ─────────────────────────────────────────────

/**
 * E-posta formatını doğrular.
 * @param {string} email
 * @returns {boolean}
 */
const isValidEmail = (email) => EMAIL_REGEX.test(email);

/**
 * Rolün geçerli olup olmadığını kontrol eder.
 * @param {string} role
 * @returns {boolean}
 */
const isValidRole = (role) => VALID_ROLES.includes(role);

/**
 * CREATE ve tam UPDATE (PUT) için zorunlu alanları doğrular.
 * Hata varsa hata mesajı string'i döner; geçerliyse null döner.
 * @param {{ name: any, email: any, role?: any, password?: any }} data
 * @returns {string|null}
 */
const validateRequired = ({ name, email, role, password }) => {
  if (!name || typeof name !== 'string' || !name.trim()) {
    return `${FIELD_LABELS.name} alanı zorunludur ve metin olmalıdır.`;
  }
  if (!email || typeof email !== 'string' || !email.trim()) {
    return `${FIELD_LABELS.email} alanı zorunludur.`;
  }
  if (!isValidEmail(email.trim().toLowerCase())) {
    return 'Lütfen geçerli bir e-posta adresi girin. (Örn: isim@domain.com)';
  }
  if (role !== undefined && role !== null && !isValidRole(role)) {
    return `Geçersiz rol. İzin verilenler: ${VALID_ROLES.join(', ')}.`;
  }
  if (password !== undefined && password !== null && typeof password === 'string' && password.length > 0 && password.length < 6) {
    return 'Şifre en az 6 karakter uzunluğunda olmalıdır.';
  }
  return null;
};

/**
 * PATCH için kısmi alanları doğrular.
 * @param {{ name?: any, email?: any, role?: any }} data
 * @returns {string|null}
 */
const validatePartial = ({ name, email, role }) => {
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
    return `${FIELD_LABELS.name} alanı boş bırakılamaz.`;
  }
  if (email !== undefined) {
    if (typeof email !== 'string' || !email.trim()) {
      return `${FIELD_LABELS.email} alanı boş bırakılamaz.`;
    }
    if (!isValidEmail(email.trim().toLowerCase())) {
      return 'Lütfen geçerli bir e-posta adresi girin.';
    }
  }
  if (role !== undefined && !isValidRole(role)) {
    return `Geçersiz rol. İzin verilenler: ${VALID_ROLES.join(', ')}.`;
  }
  return null;
};

const dbError = error => error.code === 'ER_DUP_ENTRY'
  ? { success: false, error: 'Bu e-posta adresi başka bir kullanıcı tarafından kullanılıyor.', code: 'DUPLICATE' }
  : { success: false, error: 'Veritabanı işlemi başarısız oldu.', code: 'DB_ERROR' };

// ─────────────────────────────────────────────
//  In-Memory Fallback Veri Deposu (Seed Data)
// ─────────────────────────────────────────────

let memoryUsers = [
  new User({
    id: 1,
    name: 'Berat Çelik',
    email: 'berat@alumni.edu',
    role: 'Admin',
    department: 'Bilgisayar Mühendisliği',
    graduationYear: 2024,
    password: hashPassword('password123'),
    createdAt: '2026-09-20T10:00:00.000Z'
  }),
  new User({
    id: 2,
    name: 'Prof. Dr. Ayşe Yılmaz',
    email: 'ayse.yilmaz@faculty.edu',
    role: 'Faculty',
    department: 'Yazılım Mühendisliği',
    password: hashPassword('password123'),
    createdAt: '2026-09-21T11:30:00.000Z'
  }),
  new User({
    id: 3,
    name: 'Emre Kaya',
    email: 'emre.kaya@alumni.edu',
    role: 'Alumni',
    department: 'Elektrik-Elektronik Mühendisliği',
    graduationYear: 2023,
    password: hashPassword('password123'),
    createdAt: '2026-09-22T14:15:00.000Z'
  }),
  new User({
    id: 4,
    name: 'Zeynep Demir',
    email: 'zeynep.demir@student.edu',
    role: 'Student',
    department: 'Bilgisayar Mühendisliği',
    graduationYear: 2027,
    password: hashPassword('password123'),
    createdAt: '2026-10-01T09:00:00.000Z'
  }),
  new User({
    id: 5,
    name: 'Berat Ergün',
    email: 'berat.ergun@ogr.iu.edu.tr',
    role: 'Admin',
    department: 'Yönetim Bilişim Sistemleri',
    graduationYear: 2027,
    password: hashPassword('password123'),
    createdAt: '2026-11-25T12:18:05.855Z'
  })
];

const nextUserId = () => memoryUsers.length > 0 ? Math.max(...memoryUsers.map(u => u.id)) + 1 : 1;
const isConnError = err => err && (
  err.code === 'ECONNREFUSED' ||
  err.code === 'ENOTFOUND' ||
  err.code === 'ER_ACCESS_DENIED_ERROR' ||
  err.code === 'ER_BAD_DB_ERROR' ||
  err.code === 'PROTOCOL_CONNECTION_LOST' ||
  err.name === 'AggregateError'
);

const mapUser = row => row ? new User({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  department: row.department,
  graduationYear: row.graduation_year || row.graduationYear,
  password: row.password,
  createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
  updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
}) : null;

const invalidId = id => !Number.isInteger(id) || id <= 0;
const missing = id => ({ success: false, error: `ID'si ${id} olan kullanıcı bulunamadı.` });

const UserStore = {
  async create(data = {}) {
    const { name, email, role, department, graduationYear, password } = data;
    const error = validateRequired({ name, email, role, password });
    if (error) return { success: false, error };

    const cleanEmail = email.trim().toLowerCase();
    const finalRole = role || 'Alumni';
    const finalDept = department || 'Genel';
    const finalGradYear = graduationYear ? Number(graduationYear) : null;
    const pwdHash = password ? (password.includes(':') ? password : hashPassword(password)) : null;

    try {
      const [result] = await pool.execute(
        'INSERT INTO users (name, email, role, department, graduation_year, password) VALUES (?, ?, ?, ?, ?, ?)',
        [name.trim(), cleanEmail, finalRole, finalDept, finalGradYear, pwdHash]
      );
      const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [result.insertId]);
      return { success: true, user: mapUser(rows[0]) };
    } catch (err) {
      if (isConnError(err)) {
        if (memoryUsers.some(u => u.email === cleanEmail)) {
          return { success: false, error: `Bu e-posta adresi (${cleanEmail}) zaten kayıtlı.` };
        }
        const user = new User({
          id: nextUserId(),
          name,
          email: cleanEmail,
          role: finalRole,
          department: finalDept,
          graduationYear: finalGradYear,
          password: pwdHash
        });
        memoryUsers.push(user);
        return { success: true, user };
      }
      return dbError(err);
    }
  },

  async getAll() {
    try {
      const [rows] = await pool.execute('SELECT * FROM users ORDER BY id');
      return rows.map(mapUser);
    } catch (err) {
      if (isConnError(err)) return [...memoryUsers];
      throw err;
    }
  },

  async getById(id) {
    if (invalidId(id)) return { success: false, error: 'ID pozitif bir tam sayı olmalıdır.' };
    try {
      const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [id]);
      return rows.length ? { success: true, user: mapUser(rows[0]) } : missing(id);
    } catch (err) {
      if (isConnError(err)) {
        const u = memoryUsers.find(item => item.id === id);
        return u ? { success: true, user: u } : missing(id);
      }
      throw err;
    }
  },

  async findByEmail(email) {
    if (!email || typeof email !== 'string') return null;
    const cleanEmail = email.trim().toLowerCase();
    try {
      const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [cleanEmail]);
      return rows.length ? mapUser(rows[0]) : null;
    } catch (err) {
      if (isConnError(err)) {
        return memoryUsers.find(u => u.email === cleanEmail) || null;
      }
      throw err;
    }
  },

  /**
   * Kimlik doğrulama işlemi (Login): E-posta ve şifreyi kontrol eder.
   * Başarılıysa kullanıcı ve Bearer Token döner.
   */
  async verifyCredentials(email, plainPassword) {
    if (!email || !plainPassword) {
      return { success: false, error: 'E-posta ve şifre zorunludur.' };
    }
    const user = await this.findByEmail(email);
    if (!user) {
      return { success: false, error: 'Geçersiz e-posta veya şifre.' };
    }
    if (!user.checkPassword(plainPassword)) {
      return { success: false, error: 'Geçersiz e-posta veya şifre.' };
    }

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name
    });

    return {
      success: true,
      user,
      token
    };
  },

  async update(id, data = {}) {
    if (invalidId(id)) return { success: false, error: 'ID pozitif bir tam sayı olmalıdır.' };
    const { name, email, role, department, graduationYear, password } = data;
    const error = validateRequired({ name, email, role, password });
    if (error) return { success: false, error };
    const cleanEmail = email.trim().toLowerCase();
    const finalRole = role || 'Alumni';
    const finalDept = department || 'Genel';
    const finalGradYear = graduationYear ? Number(graduationYear) : null;

    try {
      const current = await this.getById(id);
      if (!current.success) return current;

      const pwdHash = password ? (password.includes(':') ? password : hashPassword(password)) : null;

      await pool.execute(
        'UPDATE users SET name = ?, email = ?, role = ?, department = ?, graduation_year = ?, password = COALESCE(?, password), updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [name.trim(), cleanEmail, finalRole, finalDept, finalGradYear, pwdHash, id]
      );
      return this.getById(id);
    } catch (err) {
      if (isConnError(err)) {
        const index = memoryUsers.findIndex(u => u.id === id);
        if (index === -1) return missing(id);
        if (memoryUsers.some(u => u.email === cleanEmail && u.id !== id)) {
          return { success: false, error: `Bu e-posta adresi (${cleanEmail}) başka bir kullanıcı tarafından kullanılıyor.` };
        }
        const existing = memoryUsers[index];
        const updated = new User({
          id,
          name,
          email: cleanEmail,
          role: finalRole,
          department: finalDept,
          graduationYear: finalGradYear !== null ? finalGradYear : existing.graduationYear,
          password: password ? (password.includes(':') ? password : hashPassword(password)) : existing.password,
          createdAt: existing.createdAt,
          updatedAt: new Date().toISOString()
        });
        memoryUsers[index] = updated;
        return { success: true, user: updated };
      }
      return dbError(err);
    }
  },

  async patch(id, data = {}) {
    if (invalidId(id)) return { success: false, error: 'ID pozitif bir tam sayı olmalıdır.' };
    if (!['name', 'email', 'role', 'department', 'graduationYear', 'password'].some(key => data[key] !== undefined)) {
      return { success: false, error: 'En az bir geçerli alan gönderilmelidir.' };
    }
    const error = validatePartial(data);
    if (error) return { success: false, error };
    const current = await this.getById(id);
    if (!current.success) return current;
    const merged = { ...current.user.toJSON(), ...data };
    return this.update(id, merged);
  },

  async delete(id) {
    if (invalidId(id)) return { success: false, error: 'ID pozitif bir tam sayı olmalıdır.' };
    try {
      const current = await this.getById(id);
      if (!current.success) return current;
      await pool.execute('DELETE FROM users WHERE id = ?', [id]);
      return current;
    } catch (err) {
      if (isConnError(err)) {
        const index = memoryUsers.findIndex(u => u.id === id);
        if (index === -1) return missing(id);
        const [deleted] = memoryUsers.splice(index, 1);
        return { success: true, user: deleted };
      }
      throw err;
    }
  },
};

assertStoreInterface(UserStore, 'UserStore');

// ─────────────────────────────────────────────
//  Export
// ─────────────────────────────────────────────

module.exports = {
  User,
  UserStore,
  VALID_ROLES,
  isValidEmail,
  isValidRole,
  hashPassword,
  verifyPassword
};
