# 🏛️ Domain-Driven Design (DDD) Specification — Alumni Portal

> **Belge Amacı:**  
> Alumni Portal sistemindeki kullanıcılar (`Users`), roller (`Roles`), kimlik doğrulama (`Authentication`) ve yetkilendirme (`Authorization`) mimarisini Domain-Driven Design (DDD) prensiplerine göre tanımlar.
> 
> *Referans:* Tahta çalışması (Authentication / Authorization Token Flow & Role Mapping) ve [DATA_DESIGN.md](./DATA_DESIGN.md).

---

## 📑 İçindekiler
- [1. Ortak Dil (Ubiquitous Language)](#1-ortak-dil-ubiquitous-language)
- [2. Kullanıcı Varlığı ve Varlık Kökü (User Aggregate Root)](#2-kullanıcı-varlığı-ve-varlık-kökü-user-aggregate-root)
- [3. Sistem Rolleri ve Yetki Matrisi (Authorization & RBAC)](#3-sistem-rolleri-ve-yetki-matrisi-authorization--rbac)
- [4. Kimlik Doğrulama ve Token Yaşam Döngüsü (Authentication Flow)](#4-kimlik-doğrulama-ve-token-yaşam-döngüsü-authentication-flow)
- [5. Değer Nesneleri (Value Objects) ve Değişmezler (Invariants)](#5-değer-nesneleri-value-objects-ve-değişmezler-invariants)
- [6. Veri Deposu ve Sözleşmeler (Repository Contracts)](#6-veri-deposu-ve-sözleşmeler-repository-contracts)

---

## 1. Ortak Dil (Ubiquitous Language)

| Kavram | Tanım |
|---|---|
| **User (Kullanıcı)** | Sisteme kayıtlı her bireyin temel kimlik varlığı. |
| **Role (Rol)** | Kullanıcının platformdaki yetki sınırlarını ve işlevlerini belirleyen etiket (`Alumni`, `Faculty`, `Student`, `Admin`). |
| **Authentication (Kimlik Doğrulama)** | Kullanıcının iddia ettiği kişi olduğunu kanıtlama süreci (Kullanıcı adı/e-posta + şifre doğrulaması). |
| **Authorization (Yetkilendirme)** | Kimliği doğrulanmış kullanıcının belirli bir kaynağa erişim veya işlem yapma hakkının denetlenmesi. |
| **Bearer Token** | İstemci ile sunucu arasında durumsuz (stateless) kimlik ve yetki taşıyan imzalı dijital belirteç. |
| **Password Hash** | Kullanıcı parolasının güvenli şekilde tuzlanarak (salt) tek yönlü kriptografik fonksiyondan geçirilmiş hali. |

---

## 2. Kullanıcı Varlığı ve Varlık Kökü (User Aggregate Root)

```
┌────────────────────────────────────────────────────────┐
│                   User (Aggregate Root)                │
├────────────────────────────────────────────────────────┤
│ - id: UserId (Identity)                                │
│ - name: string (2..100 chars)                          │
│ - email: EmailAddress (Unique, Value Object)           │
│ - passwordHash: PasswordHash (Value Object)            │
│ - role: UserRole (Enum: Alumni|Faculty|Student|Admin)  │
│ - department: string                                   │
│ - graduationYear: integer (Optional, 1950..2035)       │
│ - createdAt: DateTime (ISO 8601)                       │
│ - updatedAt: DateTime (ISO 8601, Optional)             │
├────────────────────────────────────────────────────────┤
│ + verifyPassword(plainPassword): boolean               │
│ + changeRole(newRole, actorRole): Result               │
│ + updateProfile(data): Result                          │
│ + toSafeJSON(): object (Excludes passwordHash)         │
└────────────────────────────────────────────────────────┘
```

### Alan Spesifikasyonları

| Alan Adı | Tip | Zorunlu mu? | Kurallar & Açıklama |
|---|---|---|---|
| `id` | `integer` | ✅ Otomatik | Benzersiz pozitif tam sayı kimlik. |
| `name` | `string` | ✅ | Kullanıcının tam adı. Boşluklar trim edilir, min. 2 karakter. |
| `email` | `string` | ✅ | Standart RFC 5322 e-posta formatı. Küçük harfe dönüştürülür, sistemde tekil (unique) olmalıdır. |
| `passwordHash` | `string` | ✅ | Kullanıcı şifresinin kriptografik hash'i (SHA-256 + Salt / Scrypt). Dış dünyaya asla açık edilmez. |
| `role` | `enum` | ✅ (Varsayılan: `Alumni`) | Geçerli değerler: `Alumni`, `Faculty`, `Student`, `Admin`. |
| `department` | `string` | ❌ (Varsayılan: `Genel`) | Bölüm veya anabilim dalı (örn. "Bilgisayar Mühendisliği"). |
| `graduationYear`| `integer` | ❌ | Mezuniyet yılı veya öğrencilerin beklenen mezuniyet yılı. |
| `createdAt` | `DateTime` | ✅ Otomatik | Kullanıcının sisteme ilk kayıt olduğu zaman damgası. |
| `updatedAt` | `DateTime` | ❌ | Profilin son güncellenme zaman damgası. |

---

## 3. Sistem Rolleri ve Yetki Matrisi (Authorization & RBAC)

Sistem 4 temel kullanıcı rolüne sahiptir:

### 🎓 3.1 Roller ve Sorumluluklar

1. **Alumni (Mezun):**
   - Kendi şirketinde veya çalıştığı kurumda açık pozisyonlar için **İş/Staj İlanı (`JobPosting`)** açabilir.
   - Açılan diğer iş ilanlarına ve akademik projelere **Başvuru (`Application`)** yapabilir.
   - Fakülte duyurularını ve mezuniyet ağı listelerini görüntüleyebilir.
2. **Faculty (Akademisyen / Hoca):**
   - Bölüm, akademik etkinlik ve seminerlere ilişkin **Duyuru (`Announcement`)** yayınlayabilir, düzenleyebilir.
   - Akademik araştırma projeleri, asistanlık veya laboratuvar stajları için **İlan (`JobPosting`)** açabilir.
   - Öğrencilerin ve mezunların başvurularını değerlendirebilir.
3. **Student (Öğrenci):**
   - Mezun ve hocaların paylaştığı tüm iş, staj ve burs ilanlarını görüntüleyebilir.
   - İlanlara özgeçmiş veya başvuru notu ile **Başvuru (`Application`)** yapabilir.
   - Fakülte duyurularını takip edebilir, mezunlarla kariyer mentörlüğü iletişimi kurabilir.
4. **Admin (Sistem Yöneticisi):**
   - Kullanıcı hesaplarını yönetebilir, rolleri güncelleyebilir veya silebilir.
   - Uygunsuz duyuru veya ilanları yayından kaldırabilir.
   - Sistem loglarını (`logs/error.logs`) ve hata raporlarını denetleyebilir.

---

### 🛡️ 3.2 Yetki Matrisi (Permissions Matrix)

| Kaynak / İşlem | Guest (Anonim) | Student (Öğrenci) | Alumni (Mezun) | Faculty (Akademisyen) | Admin (Yönetici) |
|---|:---:|:---:|:---:|:---:|:---:|
| **Kayıt Olma (`POST /register`)** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Giriş Yapma (`POST /login`)** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Kullanıcı Listeleme (`GET /users`)** | ❌ | ✅ | ✅ | ✅ | ✅ |
| **Kullanıcı Düzenleme/Silme** | ❌ | Kendi profili | Kendi profili | Kendi profili | ✅ (Tümü) |
| **Duyuruları Okuma (`GET /announcements`)**| ✅ | ✅ | ✅ | ✅ | ✅ |
| **Duyuru Yayınlama (`POST /announcements`)**| ❌ | ❌ | ❌ | ✅ | ✅ |
| **İlanları Listeleme (`GET /job-postings`)**| ✅ | ✅ | ✅ | ✅ | ✅ |
| **İş İlanı Açma (`POST /job-postings`)** | ❌ | ❌ | ✅ | ✅ | ✅ |
| **İlana Başvurma (`POST /applications`)** | ❌ | ✅ | ✅ | ❌ | ✅ |
| **Başvuruları İnceleme** | ❌ | Yalnızca Kendi | İlan Sahibi | İlan Sahibi | ✅ (Tümü) |

---

## 4. Kimlik Doğrulama ve Token Yaşam Döngüsü (Authentication Flow)

Tahtada modellenen Client-Server Token mimarisi:

```
    Client (Browser / Mobile / Postman)                  Server (Express API)
             │                                                    │
             │─── 1. POST /login (username/email + password) ────▶│ (Verify credentials & hash)
             │                                                    │ (Generate Bearer Token)
             │◀── 2. Response 200 OK + { token, user } ───────────│
             │                                                    │
             │─── 3. Request (Headers: Authorization: Bearer <t>)▶│ (Verify token signature)
             │                                                    │ (Extract userId & role)
             │                                                    │ (Check Authorization / RBAC)
             │◀── 4. Response 200 OK (Protected Resource) ────────│
```

### 4.1 Token Yapısı ve Sözleşmesi
- **Format:** `Bearer <Base64Header>.<Base64Payload>.<HmacSignature>`
- **Payload İçeriği:**
  ```json
  {
    "userId": 1,
    "email": "berat@alumni.edu",
    "role": "Alumni",
    "department": "Bilgisayar Mühendisliği",
    "iat": 1795607000,
    "exp": 1795693400
  }
  ```

---

## 5. Değer Nesneleri (Value Objects) ve Değişmezler (Invariants)

1. **Email Değer Nesnesi:**
   - Boş bırakılamaz.
   - Regex: `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`
   - Küçük harfe normalize edilir.
   - Sistemde tekildir (`UNIQUE`).
2. **Password Değişmezleri:**
   - En az 6 karakter uzunluğunda olmalıdır.
   - Veritabanında asla düz metin (plain text) saklanamaz; `crypto.pbkdf2Sync` veya `crypto.scryptSync` ile güvenli şekilde hash'lenir.
3. **Role Değer Nesnesi:**
   - Yalnızca tanımlı 4 rolden biri olabilir: `['Alumni', 'Faculty', 'Student', 'Admin']`.
   - Varsayılan rol: `Alumni`.

---

## 6. Veri Deposu ve Sözleşmeler (Repository Contracts)

```typescript
interface IUserRepository {
  create(userData: CreateUserDTO): Promise<Result<User>>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: number): Promise<Result<User>>;
  getAll(): Promise<User[]>;
  update(id: number, userData: UpdateUserDTO): Promise<Result<User>>;
  delete(id: number): Promise<Result<User>>;
  verifyCredentials(email: string, plainPassword: string): Promise<Result<{ user: User, token: string }>>;
}
```
