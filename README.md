# Alumni Portal - Backend API

A robust backend service and RESTful API for the **Alumni Portal** platform. This system facilitates seamless communication and networking between alumni, fellow graduates, and faculty members (professors), fostering a collaborative academic and professional ecosystem.

> **Note:** This repository is dedicated exclusively to the **backend** architecture and API services of the project.
> 
> 🎨 **Marka & Tasarım Rehberleri (Tasarım Çapaları):**
> - Görsel marka kimliği ve logo standartları: **[brand.md](./brand.md)** · *(Sayfa içi çapa: [#brand-identity](#brand-identity))*
> - UI/UX tasarım sistemi & token şartnamesi: **[DESIGN.md](./DESIGN.md)** *(Referans: [Styles Refero — Steep](https://styles.refero.design/style/75fdb89f-ca64-41b3-af36-7a78bd09448e))* · *(Sayfa içi çapa: [#design-system](#design-system))*

### 📑 İçindekiler & Hızlı Çapalar (Quick Anchors)
- [🌐 Canlı Ortam (Live)](#-live-deployment)
- [🎯 Proje Amacı](#-project-purpose)
- [🛠 Teknoloji Yığını](#-tech-stack)
- [🧱 Katmanlı Mimari (Layers) & Out Services (Mail)](#-katmanlı-mimari-layers--out-services)
- [🛡️ Guardian & Hata Yönetimi](#️-middleware--hata-yönetim-mimarisi-guardian--logging)
- [🔐 Kimlik Doğrulama & Yetkilendirme (Auth & Roles)](#-kimlik-doğrulama--yetkilendirme-auth--roles)
- [📖 Swagger API Dokümantasyonu](#-canlı--dinamik-api-dokümantasyonu-swagger-ui)
- [📡 API Uç Noktaları](#-api-endpoints)
- [📁 Proje Dizin Yapısı](#-project-structure)
- [🎨 Marka Kimliği (brand.md)](#brand-identity)
- [◌ UI Tasarım Sistemi (DESIGN.md)](#design-system)
- [🧩 Veri Modelleri & Kurallar (DATA_DESIGN.md)](#-data-models--kurallar)

---

## 🌐 Live Deployment

Proje, ücretsiz bulut altyapısı üzerinde (**Render.com + TiDB Cloud Serverless**) canlı olarak yayınlanmaktadır:

| Kaynak | Bağlantı / Bilgi |
|---|---|
| **Ana Sayfa (Web UI)** | https://alumni-portal-api-rksr.onrender.com |
| **Swagger UI (API Docs)** | https://alumni-portal-api-rksr.onrender.com/api/swagger |
| **OpenAPI JSON** | https://alumni-portal-api-rksr.onrender.com/api/swagger.json |
| **Health Check** | https://alumni-portal-api-rksr.onrender.com/api/health |

### Canlı Altyapı Özeti
- **Web Servisi:** [Render.com](https://render.com/) (`plan: free`, `runtime: docker`) — [render.yaml](./render.yaml) Blueprint üzerinden yönetilir ve `main` dalına yapılan push'larda otomatik güncellenir (**Auto-Deploy**).
- **Veritabanı:** [TiDB Cloud](https://tidbcloud.com/) Serverless Starter (MySQL uyumlu, port `4000`, TLS/SSL zorunlu). Sunucu açılışında eksik veritabanı/tablolar (`migrations/`) ve başlangıç kayıtları (`seed.js`) otomatik uygulanır.
- **Soğuk Başlangıç (Cold Start):** Render ücretsiz planı 15 dakika hareketsizlik sonrasında uyku moduna geçtiği için ilk istekte uyanma süresi ~50 saniye kadar sürebilir.

---

## 🎯 Project Purpose

The primary objective of the **Alumni Portal** is to bridge the gap between graduates and their academic roots by providing a centralized platform where:
- **Alumni-to-Alumni Networking:** Graduates can reconnect with former classmates, share career achievements, and collaborate on professional endeavors.
- **Alumni-to-Faculty Engagement:** Alumni can stay in active communication with professors and faculty members for ongoing academic collaboration, mentorship, and guidance.
- **Career & Mentorship Opportunities:** Graduates and faculty can announce job openings, internship opportunities, and research collaborations.
- **Announcements & Reunions:** Stay up-to-date with department news, academic seminars, and alumni reunion events.

---

## 🛠 Tech Stack

- **Runtime & Language:** [Node.js](https://nodejs.org/) (JavaScript)
- **Web Framework:** [Express.js](https://expressjs.com/)
- **API Documentation:** [Swagger / OpenAPI 3.0](https://swagger.io/) (Erişim: `/api/swagger`)
- **Data Format & Interchange:** [JSON](https://www.json.org/) (JavaScript Object Notation)
- **Database:** [MySQL](https://www.mysql.com/) (ile in-memory fallback desteği)
- **Containerization:** [Docker](https://www.docker.com/) & Docker Compose
- **Architecture:** Katmanlı Mimari (Layered Architecture: Routes → Middleware → Controllers → Services → Models/DB) + Out Services (Mail) + EJS views + Guardian & Logger Middleware

---

## 🧱 Katmanlı Mimari (Layers) & Out Services

Alumni Portal backend servisi, sorumlulukların ayrılması (Separation of Concerns) prensibine dayalı **katmanlı bir mimari (Layered Architecture)** ve harici iletişimleri izole eden **Out Services (Dış Servisler)** yapısı ile tasarlanmıştır:

```text
  Client Request
       │
       ▼
┌─────────────────────────────────────────────────────────────┐
│ 1. Routing & Presentation Layer (src/routes/, views/)       │  ← URL eşleme, Swagger & EJS şablonları
├─────────────────────────────────────────────────────────────┤
│ 2. Middleware Layer (src/middleware/)                       │  ← Logger, Auth/RBAC, 404 & 5xx Guardian
├─────────────────────────────────────────────────────────────┤
│ 3. Controller Layer (src/controllers/)                      │  ← HTTP istek/yanıt yönetimi & doğrulama
├─────────────────────────────────────────────────────────────┤
│ 4. Service / Business Layer (src/services/)                 │  ← Çekirdek iş mantığı & akış orkestrasyonu
├──────────────────────────────┬──────────────────────────────┤
│ 5a. Data Access / Model Layer│ 5b. Out Services Layer       │
│     (src/models/, src/db/)   │     (src/out-services/)      │
│     MySQL + In-Memory Store  │     Mailtrap + Gemini API   │
└──────────────────────────────┴──────────────────────────────┘
```

### 1. Mimari Katmanlar (Layers)
- **Routing & Presentation Layer (`src/routes/`, `views/`):** Web ve REST API uç noktalarını tanımlar, gelen istekleri ilgili kontrolcülere yönlendirir ve EJS tabanlı sunucu taraflı görünümleri sunar.
- **Middleware Layer (`src/middleware/`):** İstek yaşam döngüsü boyunca loglama (`logger`), kimlik çözümleme/yetkilendirme (`auth.middleware`) ve hata yakalama (`guardian404`, `guardian5xx`) işlemlerini yürütür.
- **Controller Layer (`src/controllers/`):** HTTP parametrelerini ayrıştırır, servis katmanını çağırır ve istemciye uygun durum kodları (JSON veya HTML view) ile yanıt döner.
- **Service Layer (`src/services/`):** İş kurallarını, veri dönüşümlerini ve birden fazla veri kaynağı ya da dış servis gerektiren operasyonları kontrolcülerden izole ederek yönetir.
- **Data Access / Model Layer (`src/models/`, `src/db/`):** Varlık şemalarını, alan validasyonlarını, MySQL sorgularını ve bağlantı olmadığında devreye giren in-memory store yedek mekanizmasını barındırır.

### 2. Out Services — Dış Servis Entegrasyonları (`src/out-services/`)
Uygulamanın dış sistemlerle (e-posta sunucuları, üçüncü parti API'ler vb.) kurduğu giden (outbound) iletişimler çekirdek iş mantığından ayrılarak **Out Services** katmanında konumlandırılır:

- **📧 Mail Out Service (`src/out-services/mail.service.js`):**
  - Resmi `mailtrap` SDK (`MailtrapClient`) üzerinden sistemdeki e-posta gönderim süreçlerini (**Kayıt / Hoş Geldin**, **Şifre Sıfırlama & Onay**, **İş Başvurusu & Durum Güncellemesi**, **Rol Değişikliği**) tek bir dış servis adaptörüyle yönetir.
  - Ortam değişkenleri (`.env` üzerinden `MAILTRAP_TOKEN`, `MAILTRAP_SENDER_EMAIL`, `MAILTRAP_SENDER_NAME`, opsiyonel `MAILTRAP_SANDBOX_ID`) ile Mailtrap üzerinden gerçek veya Sandbox e-posta gönderimini destekler; token tanımlı olmayan yerel ortamlarda ise güvenli simülasyon (console/log fallback) modunda çalışarak iş akışını kesintiye uğratmaz.
- **🤖 AI Assistant Out Service (`src/out-services/aiAssistant.service.js`):**
  - Google Gemini API ile genel soruları yanıtlar; kariyer, iş arama, CV, mülakat ve mentorluk konularına öncelik verir. İsteğe bağlı `jobPostingId` ile portal ilanını bağlam olarak kullanır.
  - `.env` içinde `GEMINI_API_KEY` gerekir; model `GEMINI_MODEL` ile seçilebilir. API anahtarı yoksa endpoint `503` döner. Ücretsiz katman kullanım limitlerine tabidir; prompt ve yanıtlar sağlayıcı tarafından ürün geliştirmede kullanılabilir. Sohbet geçmişi portalda tutulmaz; CV, iletişim bilgisi veya başka hassas kişisel verileri göndermeyin.

---

## 🛡️ Middleware & Hata Yönetim Mimarisi (Guardian & Logging)

Uygulama, istek yaşam döngüsünü izleyen ve hataları yöneten katmanlı bir middleware mimarisine sahiptir:

1. **Logger Middleware (`src/middleware/logger.middleware.js`):**
   - Sunucuya gelen her isteğin zamanını, HTTP metodunu, rotasını, yanıt durum kodunu ve işlem süresini terminale anlık yazdırır:
     ```text
     10:20:30 POST /user 201 18ms
     14:05:28 GET /api/health 200 18ms
     ```
2. **404 Guardian Middleware (`src/middleware/guardian404.middleware.js`):**
   - Tanımsız rotalara gelen istekleri yakalar.
   - API istekleri için neden (`reason`) içeren standart JSON 404 döner.
   - Web arayüzü isteklerini otomatik olarak generic **`/404`** sayfasına yönlendirir (`redirect`).
3. **Generic 404 Görünümü (`views/404.ejs`):**
   - Kullanıcı dostu arayüz ile aranan sayfanın bulunamadığını ve sebebini gösterir; ana sayfaya, duyurulara ve iş ilanlarına hızlı dönüş bağlantıları sunar.
4. **5xx Guardian Middleware (`src/middleware/guardian5xx.middleware.js`):**
   - Uygulama genelinde fırlatılan tüm 5xx hatalarını yakalar.
   - Hassas sistem bilgilerini sızdırmadan güvenli hata yanıtı döner.
   - Hatanın tam yığın izini (stack trace), zaman damgası ve istek bilgisiyle birlikte **`logs/error.logs`** dosyasına kalıcı olarak kaydeder.
5. **Hata Günlüğü (`logs/error.logs`):**
   - Kritik sistem hatalarını dosya sisteminde izole bir şekilde saklar.

---

## 🔐 Kimlik Doğrulama & Yetkilendirme (Auth & Roles)

Alumni Portal, modern stateless Bearer Token (HMAC-SHA256 JWT) ve HttpOnly cookie mekanizmaları ile korunan katmanlı bir kimlik doğrulama ve rol tabanlı yetkilendirme (RBAC) mimarisine sahiptir:

```
    Client (Browser / Postman / Mobile)                  Server (Express API)
             │                                                    │
             │─── 1. POST /login (username/email + password) ────▶│ (Verify credentials & hash)
             │                                                    │ (Generate Bearer Token)
             │◀── 2. Response 200 OK + { token, user } ───────────│
             │                                                    │
             │─── 3. Request (Headers: Authorization: Bearer <t>)▶│ (Verify token signature)
             │                                                    │ (Extract userId & role)
             │                                                    │ (Enforce RBAC rules)
             │◀── 4. Response 200 OK (Protected Resource) ────────│
```

### 1. Sistem Rolleri ve Yetki Kapsamı
- 👑 **Admin (Yönetici):** Tam sistem denetimi, kullanıcı rolleri atama/değiştirme, veri silme ve manipülasyon (`/admin`).
- 🏛️ **Faculty (Akademisyen / Hoca):** Bölüm duyuruları yayınlama, akademik staj/araştırma ilanları açma, başvuruları inceleme.
- 💼 **Alumni (Mezun):** Sektörel iş/staj ilanları paylaşma, ilan başvurularını değerlendirme, mezunlar ve hocalarla iletişim kurma.
- 🎓 **Student (Öğrenci):** İş ve staj ilanlarını listeleme, doğrudan başvuru yapma, fakülte duyurularını ve mentörleri takip etme.

### 2. Güvenlik ve Auth Middleware Yapısı (`src/middleware/auth.middleware.js`)
- **`attachUser`:** Her istekte `Authorization: Bearer <token>` başlığını veya HttpOnly `token` çerezini okur; geçerliyse `req.user` ve EJS görünümleri için `res.locals.currentUser` nesnelerini doldurur.
- **`requireAuth`:** Oturumu zorunlu kılar; API isteklerinde 401 JSON dönerken, web isteklerini doğrudan `/login` sayfasına yönlendirir.
- **`requireRole(...roles)`:** Rol koruması sağlar; yetkisi olmayan kullanıcıları 403 Forbidden ile engeller.

### 3. Kullanıcıya Özel Sayfalar ve Dinamik Menü
- **`/dashboard`:** Giriş yapan kullanıcının rolüne (`Student`, `Alumni`, `Faculty`, `Admin`) göre otomatik olarak özelleştirilmiş gösterge paneli ve başvuru takip sayfası sunar.
- **Dinamik Navigasyon:** Hem sunucu taraflı EJS görünümlerinde hem de istemci tarafında (`public/index.html`), kullanıcının oturum ve rol durumuna göre menü öğeleri (Örn: Admin için `👑 Yönetici Paneli`, Öğrenci için `Staj Fırsatları`, `Çıkış Yap`) dinamik olarak oluşturulur.
- **Yönetici Paneli (`/admin`):** Yalnızca `Admin` rolüne sahip kullanıcılara açıktır; kullanıcı rolleri atama (`assign admin role`) ve veri silme/güncelleme imkanı sağlar.

---

## 📖 Canlı & Dinamik API Dokümantasyonu (Swagger UI)

OpenAPI 3.0 dokümantasyonu uygulama açılırken kaynak dosyalardaki `@swagger` açıklamalarından üretilir:

- 🔗 **Swagger UI Bağlantısı:** [http://localhost/api/swagger](http://localhost/api/swagger) *(veya `http://localhost:3000/api/swagger`)*
- 📄 **Ham OpenAPI JSON:** [http://localhost/api/swagger.json](http://localhost/api/swagger.json)
- 🧪 **Sayfa İçi Canlı İstek:** Swagger UI üzerinden "Try it out" butonuyla canlı istekler çalıştırılabilir.

---

## 📡 API Endpoints

| Method | Endpoint | Description | Request Body | Response Format |
|---|---|---|---|---|
| `GET` | `/api/swagger` | Interaktif Swagger UI API Dokümantasyonu | *None* | `HTML UI` |
| `GET` | `/api/swagger.json` | OpenAPI 3.0 JSON Şeması | *None* | `JSON` |
| `GET` | `/api/health` | API health check and server status | *None* | JSON |
| `POST` | `/api/assistant/chat` | Oturum açmış kullanıcı için Gemini AI sohbeti; isteğe bağlı `jobPostingId` ilan bağlamı ekler | JSON (`messages`, optional `jobPostingId`) | JSON |
| `GET` | `/404` | Generic 404 Hata Sayfası | *None* | `HTML view` |
| `GET/POST` | `/register` | Kayıt ol sayfası ve form işleme (Steep UI) | Form alanları | `HTML view` |
| `GET/POST` | `/login` | Giriş yap sayfası ve form işleme | Form alanları | `HTML view` |
| `GET/POST` | `/logout` | Oturumu sonlandırma ve çerez temizleme | *None* | `Redirect` / `JSON` |
| `GET/POST` | `/forgot-password` | Şifre sıfırlama talebi ve Mailtrap ile link gönderimi | `email` | `HTML view` |
| `GET/POST` | `/reset-password` | Tek kullanımlık token ile yeni şifre belirleme | `token`, `password` | `HTML view` |
| `GET` | `/dashboard` | Kullanıcı rolüne özel çalışma alanı (Student, Alumni, Faculty, Admin) | *None* | `HTML view` |
| `GET` | `/admin` | Yönetici paneli ve veri manipülasyonu (Yalnızca Admin) | *None* | `HTML view` |
| `POST` | `/admin/users/:id/role` | Kullanıcıya admin veya başka rol atama | Form alanları | `Redirect` |
| `POST` | `/api/auth/register` | Yeni kullanıcı kaydı, Bearer token ve hoş geldin maili | JSON | JSON |
| `POST` | `/api/auth/login` | Kimlik doğrulama (credentials -> token) | JSON | JSON |
| `POST` | `/api/auth/logout` | API oturum belirtecini temizleme | *None* | JSON |
| `POST` | `/api/auth/forgot-password` | Şifre sıfırlama bağlantısını Mailtrap ile gönderme | JSON (`email`) | JSON |
| `POST` | `/api/auth/reset-password` | Sıfırlama token'ı ile şifre güncelleme ve onay maili | JSON | JSON |
| `GET` | `/api/auth/me` | Korumalı kullanıcı profili (req + token -> response) | Bearer Token | JSON |
| `GET` | `/users` | Giriş yapanlar için salt okunur kullanıcı listesi | Oturum | `HTML view` |
| `POST` | `/users` | Kullanıcı oluştur (Yalnızca Admin) | Form alanları | `HTML view` |
| `GET/PUT/PATCH/DELETE` | `/users/:id` | Kullanıcıyı oku veya değiştir (değişiklikler yalnızca Admin) | Oturum / Form alanları | `HTML view` |
| `GET` | `/api/users` | Giriş yapanlar için kullanıcı listesi | Bearer Token | JSON |
| `POST` | `/api/users` | Kullanıcı oluştur (Yalnızca Admin) | Bearer Token + JSON | JSON |
| `GET/PUT/PATCH/DELETE` | `/api/users/:id` | Kullanıcıyı oku veya değiştir (değişiklikler yalnızca Admin) | Bearer Token + JSON | JSON |
| `GET/POST` | `/announcements` | Duyuru arayüzü ve oluşturma | Form alanları | `HTML view` |
| `GET/PUT/PATCH/DELETE` | `/announcements/:id` | Duyuru detay/düzenle/sil | Form alanları | `HTML view` |
| `GET/POST` | `/api/announcements` | Duyuruları listele veya oluştur | JSON | JSON |
| `GET/PUT/PATCH/DELETE` | `/api/announcements/:id` | Duyuruyu oku, güncelle veya sil | JSON | JSON |
| `GET/POST` | `/job-postings` | İş ilanları web arayüzü ve oluşturma | Form alanları | `HTML view` |
| `GET/POST` | `/api/job-postings` | İş ilanlarını listele veya oluştur (`title` max 120, `company` required) | JSON | JSON |
| `GET/PUT/PATCH/DELETE` | `/api/job-postings/:id` | İlanı oku, güncelle veya sil | JSON | JSON |
| `GET/POST` | `/api/users/:userId/job-postings` | Kullanıcının ilanlarını listele / ilan aç | JSON | JSON |
| `GET/POST` | `/api/applications` | Başvuruları listele veya oluştur | JSON | JSON |
| `GET/PUT/PATCH/DELETE` | `/api/applications/:id` | Başvuruyu oku, güncelle veya sil | JSON | JSON |
| `GET/POST` | `/api/job-postings/:jobPostingId/applications` | İlan başvurularını yönet (Nested) | JSON | JSON |
| `GET/POST` | `/api/users/:userId/applications` | Kullanıcı başvurularını yönet (Nested) | JSON | JSON |

---

### 📬 Testing with Postman

Tüm isteklerde `baseUrl` olarak `http://localhost:3000` veya `http://localhost` kullanılabilir. Postman koleksiyonu (`postman/collections/Alumni_Portal_API.postman_collection.json`) hem geçerli hem de geçersiz (invalid) istek senaryolarını barındırır:

#### Geçerli İstekler (Valid Requests):
1. **Health Check:** `GET /api/health`
2. **Kullanıcı Kayıt (POST):** `POST /api/users`
3. **Kullanıcı Güncelleme (PUT/PATCH):** `PUT /api/users/2`
4. **İş İlanı Yayınlama:** `POST /api/job-postings` (`title`, `company`, opsiyonel `city`, `description`)

#### Geçersiz İstekler & Guardian Testleri (Invalid Requests):
1. **Eksik E-posta ile Kullanıcı Oluşturma (400 Bad Request):**
   - `POST /api/users` body'sinde `email` gönderilmediğinde doğrulama hatası alınır.
2. **Olmayan Kullanıcı ID Sorgulama (404 Not Found):**
   - `GET /api/users/99999`
3. **120 Karakteri Aşan İlan Başlığı (400 Bad Request):**
   - `POST /api/job-postings` başlığı 120 karakteri aştığında `Başlık en fazla 120 karakter olabilir.` hatası döner.
4. **Şirket Adı Olmayan İlan (400 Bad Request):**
   - `POST /api/job-postings` `company` alanı eksik gönderildiğinde reddedilir.
5. **404 Guardian Testi (404 Not Found with reason):**
   - `GET /api/tanimsiz-bir-rota` -> `{ "success": false, "status": 404, "reason": "..." }`
6. **5xx Guardian Testi (500 Internal Server Error with reason):**
   - `GET /api/health?simulateError=true` -> 500 döner ve hata `logs/error.logs` dosyasına kaydedilir.

---

## 📁 Project Structure

```
alumni/
├── logs/
│   ├── .gitkeep                    # Log klasörünü repoda tutar
│   └── error.logs                  # 5xx sunucu hata logları (ignored)
├── migrations/
│   ├── 001_create_users.sql
│   ├── 002_create_announcements.sql
│   ├── 003_create_job_postings.sql
│   └── 004_create_applications.sql
├── src/
│   ├── config/
│   │   └── swagger.js              # Swagger / OpenAPI 3.0 yapılandırması
│   ├── controllers/                # [Controller Layer] HTTP istek ve yanıt yönetimi
│   │   ├── health.controller.js
│   │   ├── user.controller.js
│   │   ├── announcement.controller.js
│   │   ├── jobPosting.controller.js
│   │   └── application.controller.js
│   ├── db/                         # [DB] MySQL / TiDB Cloud bağlantı, migration ve seed altyapısı
│   │   ├── config.js
│   │   ├── connection.js
│   │   ├── migrate.js
│   │   └── seed.js
│   ├── middleware/                 # [Middleware] İstek ve hata yakalama
│   │   ├── index.js
│   │   ├── logger.middleware.js    # → time method route res.type duration
│   │   ├── guardian404.middleware.js # → Tanımsız rotalar & web redirect
│   │   └── guardian5xx.middleware.js # → 5xx hata yakalama & error.logs
│   ├── models/                     # [Model] Veri katmanı & validasyonlar
│   │   ├── user.model.js
│   │   ├── announcement.model.js
│   │   ├── jobPosting.model.js     # → title max 120, company req, city/desc opt
│   │   └── application.model.js
│   ├── services/                   # [Service Layer] İş mantığı ve akış orkestrasyonu
│   ├── out-services/               # [Out Services] Dış servis entegrasyonları
│   │   └── mail.service.js         # → Mailtrap API SDK dış servisi (fallback destekli)
│   ├── routes/                     # [Router] URL eşleme + @swagger
│   │   └── api/
│   ├── utils/
│   │   └── errorLogger.js          # logs/error.logs dosyasına yazıcı
│   └── index.js                    # Express uygulama girişi & middleware pipeline
├── views/
│   ├── users.ejs
│   ├── register.ejs                # Kayıt sayfası (Steep UI)
│   ├── login.ejs                   # Giriş sayfası
│   ├── forgot-password.ejs         # Şifre sıfırlama talebi sayfası
│   ├── reset-password.ejs          # Yeni şifre belirleme sayfası
│   ├── admin.ejs                   # Yönetici kontrol & manipülasyon paneli
│   ├── dashboard.ejs               # Kullanıcı rolüne özel çalışma alanı (Student/Alumni/Faculty)
│   ├── announcements.ejs
│   ├── job-postings.ejs
│   ├── applications.ejs
│   └── 404.ejs                     # Generic 404 hata sayfası
├── public/
│   ├── index.html
│   └── about.html
├── postman/
│   └── collections/
│       └── Alumni_Portal_API.postman_collection.json
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── render.yaml                     # Render.com Blueprint (Free Web Service)
├── brand.md                        # Marka kimliği ve logo standartları
├── ddd.md                          # Domain-Driven Design kullanıcı & rol şartnamesi
├── DESIGN.md                       # Steep UI/UX tasarım sistemi (Refero 75fdb89f-ca64-41b3-af36-7a78bd09448e)
├── DATA_DESIGN.md                  # Veri mimarisi ve entity belgeleri
├── WEEK2_NOTES.md                  # 2. Hafta çalışma notları
├── WEEK3_NOTES.md                  # 3. Hafta çalışma notları (Middleware, Guardian, Rules)
├── WEEK4_NOTES.md                  # 4. Hafta çalışma notları (Auth, Roles, Token, Register)
└── README.md
```

---

<a id="brand-and-design-system"></a>
<a id="brand-identity"></a>
<a id="design-system"></a>
<a id="brand-md"></a>
<a id="design-md"></a>
<a id="brand"></a>
<a id="design"></a>
## 🎨 Marka & UI Tasarım Sistemi (Brand & Design System)

Platformun görsel kimliği, arayüz bileşenleri ve stil standartları iki temel kılavuzda tanımlanmıştır:
* 🎓 **[brand.md — Marka Kimliği & Logo Rehberi](./brand.md)** *(Çapa referansı: `#brand-identity`, `#brand-md`)*: Platformun vizyonu, logo ve amblem kuralları, akademik terminoloji ve rol tanımları.
* ◌ **[DESIGN.md — Steep UI/UX Tasarım Şartnamesi](./DESIGN.md)** *(Çapa referansı: `#design-system`, `#design-md`)*: Mürekkep siyahı ve beyaz temeli, sis grisi kartlar, sayfa başına tek şeftali vurgusu, Signifier/Sohne tipografisi ve ürün arayüzü parçalarıyla editoryal düzen.
  * 🔗 **Canlı Tasarım Referansı:** [Styles Refero — Steep (`75fdb89f-ca64-41b3-af36-7a78bd09448e`)](https://styles.refero.design/style/75fdb89f-ca64-41b3-af36-7a78bd09448e)

---

## 🧩 Data Models & Kurallar

Detaylı şemalar ve sözleşmeler için bkz: **[DATA_DESIGN.md](./DATA_DESIGN.md)**

### Kısa Başvuru — JobPosting (Güncel Kurallar)

| Alan | Tür | Zorunlu | Açıklama |
|---|---|---|---|
| `id` | integer | ✅ otomatik | Benzersiz pozitif tam sayı kimlik |
| `title` | string | ✅ | İlan başlığı; **en fazla 120 karakter** |
| `company` | string | ✅ | Şirket veya kurum adı |
| `city` / `location` | string | ❌ (opsiyonel) | Şehir veya çalışma konumu |
| `description` | string | ❌ (opsiyonel) | İş tanımı ve detaylar |
| `type` | enum | ❌ | `Full-time`, `Part-time`, `Internship`, `Contract` |
| `status` | enum | ❌ | `Active`, `Closed` |

---

## 📄 License

This project is developed for educational and academic collaboration purposes.
