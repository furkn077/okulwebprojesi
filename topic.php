<?php
declare(strict_types=1);

require_once __DIR__ . '/src/bootstrap.php';

if (isset($_GET['action'])) {
    handle_api_request();
    exit;
}

$lessonId = filter_var($_GET['lessonId'] ?? null, FILTER_VALIDATE_INT);
if ($lessonId === false || $lessonId === null || $lessonId < 1) {
    http_response_code(404);
    $lesson = null;
    $course = null;
    $guide = null;
    $video = null;
} else {
    $statement = database()->prepare(
        'SELECT l.id, l.course_id, l.title, l.content, l.duration_minutes,
            c.title AS course_title, c.category
         FROM lessons l
         INNER JOIN courses c ON c.id = l.course_id
         WHERE l.id = ?'
    );
    $statement->execute([$lessonId]);
    $lesson = $statement->fetch();
    if (!$lesson) {
        http_response_code(404);
        $course = null;
        $guide = null;
        $video = null;
    } else {
        $course = ['id' => (int) $lesson['course_id'], 'title' => $lesson['course_title']];
        $guide = lesson_study_guide((int) $lesson['course_id'], $lesson['title']);
        $video = [
            'Fonksiyonlara giriş' => ['id' => 'AaGvrAjZE28', 'title' => '5dk da Fonksiyonlar Giriş - Matematik', 'channel' => 'Tonguç Akademi'],
            'Fonksiyonlarda bileşke' => ['id' => 'hH9rEa_3lxA', 'title' => 'Bileşke Fonksiyon | Fonksiyonlar 9', 'channel' => 'Rehber Matematik'],
            'Hareket ve hız' => ['id' => 'g6a4DbBT0ms', 'title' => 'Ortalama Sürat ve Hız Kavramı | Kuvvet ve Hareket', 'channel' => 'Altuğ Güneş Fizik'],
            'Hücrenin temel yapısı' => ['id' => 'vDe5hq29UKg', 'title' => 'Hücre: Organel ve Yapılarla Full Tekrar', 'channel' => 'Selin Hoca Biyoloji'],
            'Simple present tense' => ['id' => 'nvVdIJ0las0', 'title' => 'Simple Present - Grammar & Verb Tenses', 'channel' => 'Ellii'],
        ][$lesson['title']] ?? null;
    }
}

$user = public_user();
$escape = static fn (mixed $value): string => htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
$loginUrl = 'index.php?login=1&amp;next=topic&amp;lessonId=' . (int) ($lesson['id'] ?? 0);
?>
<!doctype html>
<html lang="tr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#f6f7fb" id="theme-color">
    <title><?= $lesson ? $escape($lesson['title']) . ' — ÖğrenAI' : 'Konu bulunamadı — ÖğrenAI' ?></title>
    <script src="public/theme.js"></script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="public/styles.css">
    <?php if ($lesson): ?>
        <script src="public/topic.js" defer></script>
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
            <?php if ($user): ?><a href="progress.php">İlerleme</a><?php endif; ?>
        </nav>
        <div class="topbar-actions">
            <button id="theme-toggle" class="theme-toggle" type="button" role="switch" aria-checked="false" aria-label="Koyu temaya geç">
                <span class="theme-switch-track" aria-hidden="true"><span></span></span>
                <span class="theme-toggle-label">Koyu temaya geç</span>
            </button>
            <?php if ($user): ?>
                <span class="user-name">Merhaba, <?= $escape(explode(' ', $user['name'])[0]) ?></span>
                <a class="account-button topic-account-link" href="index.php?account=1" aria-label="Hesap bilgilerini aç" title="Hesabım">
                    <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"></circle><path d="M5.5 20a6.5 6.5 0 0 1 13 0"></path></svg>
                </a>
            <?php else: ?>
                <a class="button button-quiet" href="<?= $loginUrl ?>">Giriş yap</a>
            <?php endif; ?>
        </div>
    </header>

    <?php if (!$lesson || !$guide): ?>
        <main class="topic-page">
            <section class="empty-state topic-not-found">
                <h1>Konu bulunamadı</h1>
                <p>Bu konu mevcut değil veya bağlantı geçersiz.</p>
                <a class="button button-dark" href="index.php#dersler">Derslere dön</a>
            </section>
        </main>
    <?php else: ?>
        <main id="topic-page" class="topic-page" data-lesson-id="<?= (int) $lesson['id'] ?>" data-authenticated="<?= $user ? 'true' : 'false' ?>">
            <a class="topic-back-link" href="index.php#dersler"><span aria-hidden="true">←</span> Ders listesine dön</a>
            <section class="topic-heading">
                <div class="eyebrow"><?= $escape($lesson['category']) ?> · <?= (int) $lesson['duration_minutes'] ?> DK KONU</div>
                <h1><?= $escape($lesson['title']) ?></h1>
                <p><?= $escape($lesson['course_title']) ?> · Konu videosunu izle, notları incele ve kendini sınavla.</p>
            </section>

            <section class="topic-study-column" aria-label="Konu çalışma alanı">
                <section class="topic-video-section" aria-labelledby="topic-video-title">
                    <h2 id="topic-video-title">Ders videosu</h2>
                    <?php if ($video): ?>
                        <div class="topic-video-frame">
                            <iframe
                                id="topic-video"
                                src="https://www.youtube-nocookie.com/embed/<?= rawurlencode($video['id']) ?>?rel=0&amp;enablejsapi=1&amp;origin=<?= rawurlencode((isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? 'localhost')) ?>"
                                title="<?= $escape($video['title']) ?>"
                                referrerpolicy="strict-origin-when-cross-origin"
                                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowfullscreen></iframe>
                        </div>
                        <p class="lesson-video-source"><?= $escape($video['title']) ?> · <?= $escape($video['channel']) ?>
                            <a href="https://www.youtube.com/watch?v=<?= rawurlencode($video['id']) ?>" target="_blank" rel="noopener noreferrer">YouTube'da aç ↗</a>
                        </p>
                    <?php else: ?>
                        <p class="empty-state">Bu konu için henüz video seçilmedi.</p>
                    <?php endif; ?>
                </section>

                <details class="topic-notes">
                    <summary class="topic-notes-summary">
                        <span class="eyebrow">KONU ÖZETİ</span>
                        <span class="topic-notes-title" id="topic-notes-title">Notlar <span aria-hidden="true">⌄</span></span>
                    </summary>
                    <div class="topic-notes-body">
                    <p class="topic-notes-intro"><?= $escape($lesson['content']) ?></p>
                    <div class="topic-note-grid">
                        <article class="lesson-guide-block">
                            <h3>Bu konuda öğreneceklerin</h3>
                            <ul><?= implode('', array_map(fn ($objective): string => '<li>' . $escape($objective) . '</li>', $guide['objectives'])) ?></ul>
                        </article>
                        <article class="lesson-guide-block">
                            <h3>Konu anlatımı</h3>
                            <p><?= $escape($guide['explanation']) ?></p>
                        </article>
                        <article class="lesson-guide-example">
                            <h3>Çözümlü örnek</h3>
                            <p><?= $escape($guide['worked_example']) ?></p>
                        </article>
                        <article class="lesson-guide-mistake">
                            <h3>Sık yapılan hata</h3>
                            <p><?= $escape($guide['common_mistake']) ?></p>
                        </article>
                    </div>

                    <?php if ($user): ?>
                        <form id="topic-checkpoint" class="lesson-checkpoint">
                            <h3>Kısa alıştırma</h3>
                            <fieldset disabled>
                                <legend>Alıştırma sorusu hazırlanıyor...</legend>
                            </fieldset>
                            <p class="checkpoint-feedback form-error" role="status" aria-live="polite"></p>
                            <button class="button button-light" type="submit" disabled>Yanıtı kontrol et</button>
                            <button class="button button-quiet" type="button" data-new-checkpoint hidden>Yeni soru</button>
                        </form>
                    <?php else: ?>
                        <p class="topic-login-note">Giriş yaparak alıştırmalarını ve puanlarını hesabına kaydedebilirsin. <a href="<?= $loginUrl ?>">Giriş yap</a></p>
                    <?php endif; ?>
                    </div>
                </details>

                <section class="topic-quiz-section" aria-labelledby="topic-quiz-title">
                    <h2 id="topic-quiz-title">Bilgini test et</h2>
                    <p>Her başlangıçta bu konunun soru havuzundan yeni, rastgele 20 soru seçilir.</p>
                    <?php if ($user): ?>
                        <button id="start-topic-quiz" class="button button-dark" type="button">Rastgele sorularla sınava başla <span aria-hidden="true">↗</span></button>
                    <?php else: ?>
                        <a class="button button-dark" href="<?= $loginUrl ?>">Giriş yap ve soru çöz <span aria-hidden="true">↗</span></a>
                    <?php endif; ?>
                    <div id="topic-quiz-area"></div>
                </section>
            </section>
        </main>

        <div id="xp-celebration" class="xp-celebration" role="status" aria-live="polite" hidden>
            <div class="xp-celebration-card">
                <span class="xp-celebration-star" aria-hidden="true">★</span>
                <strong class="xp-celebration-amount"></strong>
            </div>
        </div>
    <?php endif; ?>

    <footer>
        <a class="brand footer-brand" href="index.php"><span class="brand-mark">ö</span><span>öğren<span class="brand-accent">ai</span></span></a>
        <span>Merakla öğren, güvenle ilerle.</span>
        <span>© 2026 öğrenai</span>
    </footer>
    <div id="toast" class="toast" role="status" aria-live="polite"></div>
</body>
</html>
