<?php
declare(strict_types=1);

require_once __DIR__ . '/src/bootstrap.php';

if (isset($_GET['action'])) {
    handle_api_request();
    exit;
}

$user = public_user();
?>
<!doctype html>
<html lang="tr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#f6f7fb" id="theme-color">
    <title>İlerleme — ÖğrenAI</title>
    <script src="public/theme.js"></script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="public/styles.css">
    <?php if ($user): ?>
        <script src="public/progress.js" defer></script>
    <?php endif; ?>
</head>
<body>
    <header class="topbar">
        <a class="brand" href="index.php" aria-label="ÖğrenAI ana sayfa">
            <span class="brand-mark">ö</span>
            <span>öğren<span class="brand-accent">ai</span></span>
        </a>
        <nav class="desktop-nav" aria-label="Ana menü">
            <a href="index.php#dersler">Dersler</a>
            <a href="index.php#nasil-calisir">Nasıl çalışır?</a>
            <a class="is-active" href="progress.php" aria-current="page">İlerleme</a>
        </nav>
        <div class="topbar-actions">
            <button id="theme-toggle" class="theme-toggle" type="button" role="switch" aria-checked="false" aria-label="Koyu temaya geç">
                <span class="theme-switch-track" aria-hidden="true"><span></span></span>
                <span class="theme-toggle-label">Koyu temaya geç</span>
            </button>
            <?php if ($user): ?>
                <span class="user-name">Merhaba, <?= htmlspecialchars(explode(' ', $user['name'])[0], ENT_QUOTES, 'UTF-8') ?></span>
                <div class="account-control" id="account-control">
                    <button id="account-button" class="account-button" type="button" aria-label="Hesabım menüsünü aç" title="Hesabım" aria-haspopup="true" aria-expanded="false" aria-controls="account-menu">
                        <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"></circle><path d="M5.5 20a6.5 6.5 0 0 1 13 0"></path></svg>
                    </button>
                    <div id="account-menu" class="account-menu" role="menu" aria-label="Hesap menüsü" hidden>
                        <div class="account-menu-profile">
                            <span id="account-avatar" class="account-avatar" aria-hidden="true"></span>
                            <span><strong id="account-menu-name"><?= htmlspecialchars($user['name'], ENT_QUOTES, 'UTF-8') ?></strong><small>ÖğrenAI hesabı</small></span>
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
            <?php else: ?>
                <a class="button button-quiet" href="index.php?login=1&amp;next=progress">Giriş yap</a>
            <?php endif; ?>
        </div>
    </header>

    <main class="progress-page">
        <section class="progress-heading">
            <div class="eyebrow">ÖĞRENME YOLCULUĞUN</div>
            <h1>İlerlemeni takip et.</h1>
            <p>Her konu için video izleme süreni ve tamamladığın soru sayısını burada görebilirsin.</p>
        </section>

        <?php if ($user): ?>
            <div id="progress-content" aria-live="polite">
                <div class="empty-state">İlerlemen yükleniyor...</div>
            </div>
        <?php else: ?>
            <section class="progress-login empty-state">
                <h2>İlerlemeni görmek için giriş yap</h2>
                <p>Video sürelerin ve çözdüğün sorular hesabına kaydedilir.</p>
                <a class="button button-dark" href="index.php?login=1&amp;next=progress">Giriş yap <span aria-hidden="true">↗</span></a>
            </section>
        <?php endif; ?>
    </main>

    <dialog id="account-dialog" class="modal">
        <section class="modal-card account-modal" aria-labelledby="account-title">
            <button class="account-back" id="account-back" type="button"><span aria-hidden="true">←</span> Hesap menüsü</button>
            <button class="modal-close" type="button" data-close aria-label="Kapat">×</button>
            <div id="account-content"><p>Hesap bilgileri yükleniyor...</p></div>
        </section>
    </dialog>

    <footer>
        <a class="brand footer-brand" href="index.php"><span class="brand-mark">ö</span><span>öğren<span class="brand-accent">ai</span></span></a>
        <span>Merakla öğren, güvenle ilerle.</span>
        <span>© 2026 öğrenai</span>
    </footer>
    <div id="toast" class="toast" role="status" aria-live="polite"></div>
</body>
</html>
