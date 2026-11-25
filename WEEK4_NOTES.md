# 📓 4. Hafta Çalışma Notları (Week 4 Notes)

**Tarih:** 25 Kasım 2026  
**Proje:** Alumni Portal - Backend & Web API  
**Konu:** Kimlik Doğrulama (Authentication), Yetkilendirme (Authorization), Token Yaşam Döngüsü, Admin Paneli, Dinamik Menü ve Kullanıcı Özel Sayfaları

---

## 📌 Tahtada Belirlenen Görevler

```text
- Authentication
- Authorization [Öne Çıkarılan / Boxed]

Client                               Server
  │                                    │
  ├─── username / password ───────────▶│
  │◀── response + token ───────────────┤
  │                                    │
  ├─── req + token ───────────────────▶│
  │◀── response ───────────────────────┤

① Update ddd.md for users and their roles in the sys.
② Prepare register page and functionality with inputs what you want
③ Login and logout
④ Auth Middleware
⑤ Create Admin panel
   -> assign admin role to you
   -> access panel and manipulate the data
⑥ Dynamic navigation (menu items) by using user role
⑦ Prepare user-spesific pages
⑧ Add Auth section to README.md
Commit & Push
```

---

## 🚀 Yapılan İşlemlerin Detayları

### 1. Adım: `ddd.md` Dosyası ve Sistem Rollerinin Tanımlanması
- **`ddd.md` (Domain-Driven Design Specification)** dokümanı oluşturuldu ve `DATA_DESIGN.md` senkronize edildi.
- **Sistem Rolleri:** `Admin` (Yönetici), `Faculty` (Akademisyen), `Alumni` (Mezun), `Student` (Öğrenci).
- **Varlık Modeli:** Kullanıcı varlığına `passwordHash`, `role` (Student dahil), `graduationYear` alanları eklendi.
- **Güvenlik:** `crypto.scryptSync` ile parola tuzlama ve doğrulama geliştirildi.

### 2. Adım: Kayıt Sayfası ve Fonksiyonelliği (`/register`)
- **Web Görünümü (`views/register.ejs`):**
  - Steep tasarım sistemine uygun minimal editoryal kart yapısı.
  - Form Girdileri: `name`, `email`, `role`, `department`, `graduationYear`, `password`, `confirmPassword`.
  - Başarılı kayıtta tahtadaki akışa uygun **Bearer Token** üretimi ve gösterimi.
- **API:** `POST /api/auth/register` JSON tabanlı kayıt uç noktası.

### 3. Adım: Giriş ve Çıkış İşlemleri (Login & Logout)
- **Web Görünümü (`views/login.ejs`):**
  - Kullanıcı e-posta ve şifre ile giriş yapar.
  - Başarılı girişte hem Bearer Token hem de güvenli HttpOnly `token` çerezi (`Set-Cookie`) oluşturulur.
- **Çıkış (`/logout`):**
  - `GET /logout` ve `POST /logout`: Çerezi temizler ve `/login?loggedOut=1` adresine yönlendirir.
  - `POST /api/auth/logout`: API oturumunu sonlandırır.

### 4. Adım: Auth Middleware (`src/middleware/auth.middleware.js`)
- **`attachUser`:** Her gelen istekte `Authorization: Bearer <token>` başlığını veya `token` çerezini çözer; `req.user` ve EJS için `res.locals.currentUser` nesnelerini oluşturur.
- **`requireAuth`:** Oturumu zorunlu kılar; API için 401, Web için `/login` yönlendirmesi yapar.
- **`requireRole(...roles)`:** Rol tabanlı erişim kontrolü (RBAC) sağlar; yetkisiz erişimlerde 403 hatası üretir.

### 5. Adım: Admin Paneli ve Veri Manipülasyonu (`/admin`)
- **Admin Rolü Atama:** Seed verilerinde ve model deposunda kullanıcı kimliği 1 olan **Berat Çelik** kullanıcısına `Admin` rolü tanımlandı.
- **Yönetim Arayüzü (`views/admin.ejs`):**
  - Yalnızca `Admin` rolüne sahip kullanıcılar erişebilir (`requireRole('Admin')`).
  - **Kullanıcı Yönetimi:** Kullanıcı listeleme, silme ve herhangi bir kullanıcıya **Admin, Faculty, Alumni, Student** rolü atama (`POST /admin/users/:id/role`).
  - **İlan Yönetimi:** İlan durumunu `Active` / `Closed` olarak değiştirme ve ilan silme.
  - **Duyuru Yönetimi:** İstenmeyen duyuruları yayından kaldırma/silme.

### 6. Adım: Rol Bazlı Dinamik Navigasyon (Dynamic Navigation)
- Kullanıcının oturum ve rol durumuna göre menü öğeleri otomatik olarak uyarlanır:
  - **Giriş Yapılmamışsa:** `Ana Sayfa`, `Mezun Ağı`, `İş & Staj`, `Duyurular`, `Giriş Yap`, `Kayıt Ol`.
  - **Admin İse:** `👑 Yönetici Paneli` bağlantısı, kullanıcı profili ve `Çıkış Yap`.
  - **Akademisyen İse:** `📢 Duyuru Ekle`, `📋 Başvurular`.
  - **Mezun İse:** `💼 İlan Ver`, `İlan Başvuruları`.
  - **Öğrenci İse:** `🔍 Staj Ara`, `Başvurularım`.
- Hem EJS görünümlerinde (`views/partials/navbar.ejs`) hem de istemci tarafında (`public/index.html`) dinamik menü aktif edildi.

### 7. Adım: Kullanıcıya Özel Sayfalar (`/dashboard`)
- **Controller & Görünüm:** `src/controllers/dashboard.controller.js` ve `views/dashboard.ejs`.
- Kullanıcının rolüne göre özelleşen çalışma alanı:
  - **Öğrenci:** Başvurulan iş/staj ilanlarının durumları (Pending, Reviewed, Accepted, Rejected) ve önerilen staj ilanları.
  - **Mezun:** Açılan ilanlar ve başvuru takip listesi.
  - **Akademisyen:** Bölüm duyuruları ve akademik iş birlikleri.
  - **Yönetici:** Sistem özeti ve doğrudan yönetim paneline geçiş.

### 8. Adım: README.md Auth Bölümü Ekleme
- `README.md` içerisine **🔐 Kimlik Doğrulama & Yetkilendirme (Auth & Roles)** başlığı eklendi.
- Client-Server şeması, sistem rolleri, token kullanımı, `/admin`, `/dashboard`, `/login`, `/logout` uç noktaları detaylandırıldı.
