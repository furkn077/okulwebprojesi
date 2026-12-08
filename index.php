<?php
declare(strict_types=1);

require_once __DIR__ . '/src/bootstrap.php';

if (isset($_GET['action'])) {
    handle_api_request();
    exit;
}
?>
<!doctype html>
<html lang="tr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#f6f7fb" id="theme-color">
    <title>ÖğrenAI — Öğrenmenin yeni yolu</title>
    <script src="public/theme.js"></script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="public/styles.css">
    <script src="public/app.js" defer></script>
</head>
<body>
    <header class="topbar">
        <a class="brand" href="#" aria-label="ÖğrenAI ana sayfa">
            <span class="brand-mark">ö</span>
            <span>öğren<span class="brand-accent">ai</span></span>
        </a>
        <nav class="desktop-nav" aria-label="Ana menü">
            <a href="#dersler">Dersler</a>
            <a href="#nasil-calisir">Nasıl çalışır?</a>
            <a id="progress-link" href="progress.php" hidden>İlerleme</a>
        </nav>
        <div class="topbar-actions">
            <button id="theme-toggle" class="theme-toggle" type="button" role="switch" aria-checked="false" aria-label="Koyu temaya geç">
                <span class="theme-switch-track" aria-hidden="true"><span></span></span>
                <span class="theme-toggle-label">Koyu temaya geç</span>
            </button>
            <span id="user-name" class="user-name" hidden></span>
            <div class="account-control" id="account-control" hidden>
                <button id="account-button" class="account-button" type="button" aria-label="Hesabım menüsünü aç" title="Hesabım" aria-haspopup="true" aria-expanded="false" aria-controls="account-menu">
                <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"></circle><path d="M5.5 20a6.5 6.5 0 0 1 13 0"></path></svg>
                </button>
                <div id="account-menu" class="account-menu" role="menu" aria-label="Hesap menüsü" hidden>
                    <div class="account-menu-profile">
                        <span id="account-avatar" class="account-avatar" aria-hidden="true"></span>
                        <span><strong id="account-menu-name"></strong><small>ÖğrenAI hesabı</small></span>
                    </div>
                    <button class="account-menu-item" type="button" role="menuitem" data-account-view="details">
                        <span class="account-menu-icon" aria-hidden="true">◎</span> Hesap bilgisi
                    </button>
                    <button class="account-menu-item" type="button" role="menuitem" data-account-view="settings">
                        <span class="account-menu-icon" aria-hidden="true">⚙</span> Ayarlar
                    </button>
                    <button id="logout-button" class="account-menu-item account-menu-logout" type="button" role="menuitem">
                        <span class="account-menu-icon" aria-hidden="true">↪</span> Oturumu kapat
                    </button>
                </div>
            </div>
            <button id="login-button" class="button button-quiet" type="button">Giriş yap</button>
            <button id="register-button" class="button button-dark" type="button">Ücretsiz kayıt ol <span aria-hidden="true">↗</span></button>
        </div>
    </header>

    <main>
        <section class="hero">
            <div class="hero-copy">
                <div class="eyebrow"><span class="sparkle">✳</span> YENİ NESİL ÖĞRENME DENEYİMİ</div>
                <h1>Merak et.<br><span class="headline-highlight">Öğren. İlerle.</span></h1>
                <p class="hero-description">Derslerini kendi hızında keşfet, bilgini sınavlarla ölç. Takıldığın yerde yapay zekâ öğretmenin hep yanında.</p>
                <div class="hero-actions">
                    <a class="button button-dark button-large" href="#dersler">Dersleri keşfet <span aria-hidden="true">↗</span></a>
                    <button class="button button-light button-large" id="hero-register" type="button"><span class="play-icon">▶</span> Hemen başla</button>
                </div>
                <div class="social-proof">
                <span><strong>4 farklı ders</strong> ve örnek içeriklerle hemen başla</span>
                </div>
            </div>
            <div class="hero-visual" aria-label="Kişiselleştirilmiş öğrenme ekranı">
                <div class="orbit orbit-one"></div>
                <div class="orbit orbit-two"></div>
                <div class="floating-note note-top"><span class="note-icon note-yellow">✦</span><span><strong>Harika gidiyorsun!</strong><small>Bugün 3 ders tamamladın</small></span></div>
                <div class="study-card">
                    <div class="study-card-head"><span class="live-dot"></span> ÖĞRENME ALANIN <span class="more-dots">•••</span></div>
                    <div class="study-title">Bugün ne öğrenmek<br>istersin?</div>
                    <div class="progress-label"><span>Haftalık hedef</span><strong>4 / 5 saat</strong></div>
                    <div class="progress-track"><span></span></div>
                    <div class="study-course">
                        <div class="course-symbol purple">∑</div>
                        <span><strong>Matematik</strong><small>Fonksiyonlar · 6 konu</small></span>
                        <span class="course-arrow">↗</span>
                    </div>
                    <div class="study-course">
                        <div class="course-symbol orange">⚛</div>
                        <span><strong>Fizik</strong><small>Hareket ve kuvvet · 4 konu</small></span>
                        <span class="course-arrow">↗</span>
                    </div>
                </div>
                <div class="floating-note note-bottom"><span class="note-icon note-violet">✳</span><span><strong>AI öğretmenin burada</strong><small>Sorularını birlikte çözelim</small></span><span class="note-chat">↗</span></div>
                <span class="decor decor-star">✳</span><span class="decor decor-plus">＋</span>
            </div>
        </section>

        <section class="benefit-strip" id="nasil-calisir">
            <div><span class="benefit-icon icon-lilac">◎</span><span><strong>Kendi hızında öğren</strong><small>Sana uygun tempoda ilerle</small></span></div>
            <div><span class="benefit-icon icon-peach">✓</span><span><strong>Bilgini test et</strong><small>Mini sınavlarla gelişimini gör</small></span></div>
            <div><span class="benefit-icon icon-mint">✳</span><span><strong>AI ile keşfet</strong><small>Her soruna anlaşılır yanıt al</small></span></div>
        </section>

        <section class="courses-section" id="dersler">
            <div class="section-heading">
                <div><div class="eyebrow">ÖĞRENME YOLCULUĞUN</div><h2>İlgini çeken bir yerden başla.</h2><p>Sevdiğin dersleri seç, öğrenmek hiç bu kadar kolay olmamıştı.</p></div>
                <a class="text-link" href="#dersler">Tüm dersler <span aria-hidden="true">↗</span></a>
            </div>
            <div id="course-list" class="course-grid" aria-live="polite">
                <div class="empty-state">Dersler yükleniyor...</div>
            </div>
        </section>

        <section class="ai-banner">
            <div class="ai-banner-icon">✳</div>
            <div><div class="eyebrow">KAFANA TAKILAN MI VAR?</div><h2>Yapay zekâ öğretmeninle konuş.</h2><p>Konuyu farklı bir şekilde anlatmasını iste, örnek çözmesini söyle. Öğrenene kadar yanındayız.</p></div>
            <button class="button button-dark" id="ai-open" type="button">AI öğretmenine sor <span aria-hidden="true">↗</span></button>
            <span class="banner-decoration">✳</span>
        </section>
    </main>

    <footer><a class="brand footer-brand" href="#"><span class="brand-mark">ö</span><span>öğren<span class="brand-accent">ai</span></span></a><span>Merakla öğren, güvenle ilerle.</span><span>© 2026 öğrenai</span></footer>

    <dialog id="auth-dialog" class="modal">
        <form id="auth-form" class="modal-card">
            <button class="modal-close" type="button" data-close aria-label="Kapat">×</button>
            <div class="eyebrow">ÖĞRENMEYE BUGÜN BAŞLA</div>
            <h2 id="auth-title">Hesabını oluştur</h2>
            <p id="auth-description">Derslerini kaydet, sınavlarını çöz ve öğrenme yolculuğunu takip et.</p>
            <label id="name-field">Adın<input name="name" autocomplete="name" minlength="2" placeholder="Ad Soyad" required></label>
            <label>E-posta<input name="email" type="email" autocomplete="email" placeholder="ornek@mail.com" required></label>
            <label>Şifre<input name="password" type="password" autocomplete="new-password" minlength="8" placeholder="En az 8 karakter" required></label>
            <p id="auth-error" class="form-error" role="alert"></p>
            <button id="auth-submit" class="button button-dark button-full" type="submit">Ücretsiz kayıt ol <span aria-hidden="true">↗</span></button>
            <p class="switch-auth"><span id="switch-copy">Zaten hesabın var mı?</span> <button id="switch-auth" type="button">Giriş yap</button></p>
        </form>
    </dialog>

    <dialog id="account-dialog" class="modal">
        <section class="modal-card account-modal" aria-labelledby="account-title">
            <button class="account-back" id="account-back" type="button"><span aria-hidden="true">←</span> Hesap menüsü</button>
            <button class="modal-close" type="button" data-close aria-label="Kapat">×</button>
            <div id="account-content"><p>Hesap bilgileri yükleniyor...</p></div>
        </section>
    </dialog>

    <dialog id="lesson-dialog" class="modal">
        <div class="xp-celebration" role="status" aria-live="polite" hidden>
            <div class="xp-celebration-card">
                <span class="xp-celebration-star" aria-hidden="true">★</span>
                <strong class="xp-celebration-amount"></strong>
            </div>
        </div>
        <div class="modal-card lesson-modal">
            <button class="modal-close" type="button" data-close aria-label="Kapat">×</button>
            <div id="lesson-content"></div>
        </div>
    </dialog>

    <dialog id="lesson-video-dialog" class="modal">
        <div class="xp-celebration" role="status" aria-live="polite" hidden>
            <div class="xp-celebration-card">
                <span class="xp-celebration-star" aria-hidden="true">★</span>
                <strong class="xp-celebration-amount"></strong>
            </div>
        </div>
        <div class="modal-card lesson-video-modal">
            <button class="modal-close" type="button" data-close aria-label="Kapat">×</button>
            <div id="lesson-video-content"></div>
        </div>
    </dialog>

    <dialog id="ai-dialog" class="modal">
        <div class="modal-card ai-modal">
            <button class="modal-close" type="button" data-close aria-label="Kapat">×</button>
            <div class="eyebrow">KİŞİSEL AI ÖĞRETMENİN</div>
            <h2>Birlikte keşfedelim.</h2>
            <p>Takıldığın konuyu yaz; sana adım adım ve anlaşılır bir şekilde anlatalım.</p>
            <form id="ai-form"><label for="ai-topic">Hangi konuyu öğrenmek istersin?</label><textarea id="ai-topic" rows="3" maxlength="1000" placeholder="Örneğin: Fonksiyonlarda bileşke nasıl bulunur?" required></textarea><button id="ai-submit" class="button button-dark button-full" type="submit">Açıklama iste <span aria-hidden="true">↗</span></button></form>
            <div id="ai-answer" class="ai-answer" aria-live="polite" hidden></div>
        </div>
    </dialog>

    <dialog id="quiz-dialog" class="modal">
        <div class="xp-celebration" role="status" aria-live="polite" hidden>
            <div class="xp-celebration-card">
                <span class="xp-celebration-star" aria-hidden="true">★</span>
                <strong class="xp-celebration-amount"></strong>
            </div>
        </div>
        <div class="modal-card quiz-modal">
            <button class="modal-close" type="button" data-close aria-label="Kapat">×</button>
            <div id="quiz-content"></div>
        </div>
    </dialog>

    <div id="toast" class="toast" role="status" aria-live="polite"></div>
</body>
</html>
