# ÖğrenAI — ilk sürüm

Türkçe bir online öğrenme platformu için ilk çalışan ürün iskeleti: öğrenci kaydı ve girişi, ders ve konu içerikleri, kısa sınavlar ve yapılandırılabilir bir AI konu anlatımı.

## Plan ve mevcut kapsam

1. **Eğitim deneyimi:** Responsive ana sayfa, ders kataloğu, örnek konu anlatımları ve sınav ekranı — hazır.
2. **PHP ve MySQL:** PDO bağlantısı, öğrenci oturumları, parola hash'leri, dersler ve sınav sonuçları — hazır.
3. **Yapay zekâ:** OpenAI uyumlu sohbet API'sine sunucu tarafı bağlantı. API anahtarı eklenince çalışır; anahtar olmadan eksik kurulum kullanıcıya açıkça bildirilir.
4. **Sonraki geliştirme adımları:** Yönetici paneli ve yeni ders/soru ekleme, öğrenci ilerleme ekranı, parola sıfırlama, üretim ortamı güvenlik/dağıtım ayarları.

## Konu dersleri ve soru havuzları

Her konuya ait 40 soru `database/question-pools/<ders-id>-<konu-slug>.json` dosyasında tutulur. Her soru `prompt`, dört elemanlı `options`, sıfır tabanlı `correct_option`, `difficulty` (`easy`, `medium`, `hard`) ve doğru cevabı açıklayan `explanation` alanlarını içerir. Sınav başına havuzdan farklı zorluklarda 20 soru seçilir; sorular boş bırakılabilir ve doğru yanıtlarla açıklamalar yalnızca sınav gönderildikten sonra döndürülür. Kısa alıştırma da aynı konu havuzundan, oturum boyunca soruları tekrar etmeden karıştırarak sunar.

Beş pilot konu için öğrenme hedefleri, anlatım, çözümlü örnek ve sık yapılan hata `database/lesson-guides/` altında tutulur. Kısa alıştırma yanıtı sunucuda doğrulanır.

## Ders videoları

Her konuya atanmış YouTube video kimliği, başlığı ve kanalı `topic.php` içindeki video eşlemesinde tutulur. Konu sayfasında video notların üzerinde gösterilir; notlar açıldığında video duraklatılır, konu sayfasından ayrılınca oynatıcı kapanır. YouTube'da izlemek için doğrudan bağlantı da sunulur.

## Öğrenci ilerlemesi

Üst menüdeki **İlerleme** sayfası her konu için izlenen video süresini ve tamamlanan sınavlardaki soru sayısını gösterir. Video süresi yalnızca kullanıcı giriş yapmışken ve video oynatılırken kaydedilir. Yeni kurulumlarda tablo `database/schema.sql` ile oluşturulur. Mevcut veritabanına bu özelliği eklemek için phpMyAdmin'de `database/lesson-progress-migration.sql` dosyasını içe aktar.

Ana sayfa ve ilerleme sayfasındaki **Koyu tema** anahtarı görünüm tercihini tarayıcıda saklar; seçimin tüm sayfalarda ve sonraki ziyaretlerde uygulanır.

### Öğrenme puanı ve seviyeler

XP yalnızca sunucuda doğrulanan etkinliklerden verilir: sınavı bitirmek 5 XP, doğru yanıt başına 2 XP, doğru kısa alıştırma başına 5 XP ve tamamlanan video başına 10 XP. Bir video ödülü için YouTube oynatıcısı sona ulaşmalı ve oturumda videonun en az %90'ı aktif izlenmiş olmalıdır. Her konu ve ödül türü için günde en fazla üç etkinlik puan getirir; ilk etkinlik tam, sonraki tamamlamalar yarım puan verir. Her 100 toplam XP yeni bir seviye açar. Puan geçmişi öğrenciye özeldir ve geriye dönük mevcut izleme/sınav kayıtlarından puan üretilmez.

Yeni veritabanlarında XP tablosu `database/schema.sql` ile oluşturulur. Mevcut kurulumlarda phpMyAdmin üzerinden `database/learning-rewards-migration.sql` dosyasını içe aktar. Aynı migration tekrar çalıştırılabilir.

## Gereksinimler

- PHP 8.1 veya üzeri; `pdo_mysql`, `mbstring`, `curl` eklentileri etkin.
- MySQL 8.0 veya uyumlu MariaDB.
- Dersler ve sınavlar, dış JavaScript/CSS paket yöneticisi gerektirmez. Yazı tipi bağlantısı internet erişimi olduğunda Google Fonts kullanır.
- AI açıklaması için isteğe bağlı bir OpenAI uyumlu servis API anahtarı.

## Yerel kurulum (PowerShell)

1. PHP 8.4 ve MySQL 8.4 için PowerShell'de `winget install --id PHP.PHP.8.4 --exact` ve `winget install --id Oracle.MySQL --exact` komutlarını çalıştır. MySQL kurulumu yönetici izni isteyebilir. Kurulumdan sonra yeni bir PowerShell penceresi aç.
2. PHP uzantılarını etkinleştir. Yeni bir PHP klasörü kuruyorsan:

   ```powershell
   $phpDir = Split-Path (Get-Command php).Source
   Copy-Item (Join-Path $phpDir "php.ini-development") (Join-Path $phpDir "php.ini")
   Add-Content (Join-Path $phpDir "php.ini") @(
       "extension_dir=`"$phpDir\ext`"",
       "extension=pdo_mysql",
       "extension=mbstring",
       "extension=curl"
   )
   ```

   Zaten bir `php.ini` dosyan varsa kopyalama adımını atla. İstenen uzantıların yüklendiğini `php -m` ile doğrula.
3. Şema ve örnek dersleri MySQL'e yükle:

   ```powershell
   cmd /c "mysql -u root -p < database\schema.sql"
   ```

4. Veritabanı bağlantı bilgilerini ayarla (terminal penceresine özgüdür):

   ```powershell
   $env:DB_HOST = "127.0.0.1"
   $env:DB_PORT = "3306"
   $env:DB_NAME = "ogrenai"
   $env:DB_USER = "root"
   $env:DB_PASSWORD = "yerel-mysql-parolan"
   ```

5. İsteğe bağlı AI desteğini etkinleştir:

   ```powershell
   $env:AI_API_KEY = "api-anahtarin"
   # İsteğe bağlı: $env:AI_API_URL ve $env:AI_MODEL ile uyumlu servis/model seç.
   ```

6. Proje kökünde PHP geliştirme sunucusunu başlat:

   ```powershell
   php -S 127.0.0.1:8000
   ```

   Tarayıcıda `http://127.0.0.1:8000` adresini aç. Sunucu için kullanılan PowerShell penceresini açık tut.

## Güvenlik notları

Kullanıcı parolaları `password_hash` ile saklanır; SQL sorguları parametreli hazırlanır; oturum çerezi `HttpOnly` ve `SameSite=Lax` kullanır. AI anahtarı tarayıcıya gönderilmez, sunucu ortam değişkeninde tutulur. Gerçek kullanıma açmadan önce HTTPS, ayrıcalığı kısıtlı bir veritabanı kullanıcısı, istek hız sınırlaması, CSRF koruması ve düzenli yedekleme ekle.
