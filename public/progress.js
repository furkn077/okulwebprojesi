const content = document.querySelector("#progress-content");
const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

async function accountApi(action, options = {}) {
    const response = await fetch(`progress.php?action=${encodeURIComponent(action)}`, {
        method: options.method || "GET",
        headers: options.body ? { "Content-Type": "application/json" } : {},
        body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "İstek tamamlanamadı.");
    return payload;
}

function showToast(message) {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("visible");
    window.setTimeout(() => element.classList.remove("visible"), 3000);
}

function formatAccountDate(value) {
    const date = new Date(String(value).replace(" ", "T"));
    return Number.isNaN(date.getTime())
        ? escapeHtml(value)
        : new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function closeAccountMenu() {
    const menu = $("#account-menu");
    const button = $("#account-button");
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
}

function renderAccount(account, attempts) {
    const attemptList = attempts.length
        ? `<ul class="account-attempts">${attempts.map((attempt) => `
            <li class="account-attempt">
                <span><strong>${escapeHtml(attempt.course_title)}</strong><small>${formatAccountDate(attempt.attempted_at)}</small></span>
                <span class="account-score">${Number(attempt.score)}<small> / 100</small></span>
            </li>`).join("")}</ul>`
        : '<p class="account-empty">Henüz sınav çözmedin. Bir ders açıp mini sınavını deneyebilirsin.</p>';

    $("#account-content").innerHTML = `
        <div class="eyebrow">HESAP BİLGİLERİ</div>
        <h2 id="account-title">Hesap bilgisi</h2>
        <dl class="account-details">
            <div><dt>Ad soyad</dt><dd>${escapeHtml(account.name)}</dd></div>
            <div><dt>E-posta</dt><dd>${escapeHtml(account.email)}</dd></div>
            <div><dt>Üyelik tarihi</dt><dd>${formatAccountDate(account.created_at)}</dd></div>
            <div><dt>Şifre</dt><dd>Gizli tutulur · yalnızca şifrelenmiş özeti saklanır</dd></div>
        </dl>
        <h3 class="account-section-title">Son sınavların</h3>
        ${attemptList}`;
}

async function openAccountView(view) {
    closeAccountMenu();
    const accountContent = $("#account-content");
    const accountDialog = $("#account-dialog");

    if (view === "settings") {
        accountContent.innerHTML = `
            <div class="eyebrow">HESAP TERCİHLERİ</div>
            <h2 id="account-title">Ayarlar</h2>
            <p class="account-intro">Profil bilgilerini ve şifre güvenliğini buradan yönetebilirsin.</p>
            <section class="settings-section settings-profile" aria-labelledby="profile-settings-title">
                <h3 id="profile-settings-title">Profil bilgileri</h3>
                <p>Adını, soyadını ve e-posta adresini güncelle.</p>
                <form id="update-account-form" class="settings-form">
                    <label>Ad<input name="firstName" type="text" autocomplete="given-name" maxlength="100" required></label>
                    <label>Soyad<input name="lastName" type="text" autocomplete="family-name" maxlength="100" required></label>
                    <label class="settings-email-field">E-posta adresi<input name="email" type="email" autocomplete="email" maxlength="190" required></label>
                    <p id="profile-error" class="form-error" role="alert"></p>
                    <button class="button button-dark button-full" type="submit" disabled>Profil bilgilerini kaydet</button>
                </form>
            </section>
            <section class="settings-section settings-security" aria-labelledby="password-settings-title">
                <h3 id="password-settings-title">Şifre ve güvenlik</h3>
                <p>Hesabını güvende tutmak için güçlü ve benzersiz bir şifre kullan.</p>
                <form id="change-password-form" class="settings-form">
                    <label>Mevcut şifre<input name="currentPassword" type="password" autocomplete="current-password" required></label>
                    <label>Yeni şifre<input name="newPassword" type="password" autocomplete="new-password" minlength="8" required></label>
                    <label>Yeni şifreyi tekrar gir<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" required></label>
                    <p id="password-error" class="form-error" role="alert"></p>
                    <button class="button button-dark button-full" type="submit">Şifreyi güncelle</button>
                </form>
            </section>`;

        const accountForm = $("#update-account-form");
        const accountSubmit = accountForm.querySelector('button[type="submit"]');
        accountDialog.showModal();
        try {
            const { account } = await accountApi("account");
            if (!accountForm.isConnected) return;
            const nameParts = account.name.trim().split(/\s+/);
            accountForm.elements.firstName.value = nameParts.shift() || "";
            accountForm.elements.lastName.value = nameParts.join(" ");
            accountForm.elements.email.value = account.email;
            accountSubmit.disabled = false;
        } catch (error) {
            if (accountForm.isConnected) $("#profile-error").textContent = error.message;
        }

        accountForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const submit = accountForm.querySelector('button[type="submit"]');
            submit.disabled = true;
            $("#profile-error").textContent = "";
            try {
                const { user } = await accountApi("update-account", {
                    method: "POST",
                    body: {
                        name: [accountForm.elements.firstName.value, accountForm.elements.lastName.value]
                            .map((part) => part.trim())
                            .filter(Boolean)
                            .join(" "),
                        email: accountForm.elements.email.value.trim(),
                    },
                });
                $("#account-menu-name").textContent = user.name;
                $("#account-avatar").textContent = Array.from(user.name.trim())[0]?.toLocaleUpperCase("tr-TR") || "";
                document.querySelector(".user-name").textContent = `Merhaba, ${user.name.split(" ")[0]}`;
                showToast("Profil bilgilerin güncellendi.");
            } catch (error) {
                $("#profile-error").textContent = error.message;
            } finally {
                submit.disabled = false;
            }
        });

        $("#change-password-form").addEventListener("submit", async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const formData = new FormData(form);
            const newPassword = String(formData.get("newPassword") || "");
            if (newPassword !== formData.get("confirmPassword")) {
                $("#password-error").textContent = "Yeni şifreler eşleşmiyor.";
                return;
            }
            const submit = form.querySelector('button[type="submit"]');
            submit.disabled = true;
            $("#password-error").textContent = "";
            try {
                await accountApi("change-password", {
                    method: "POST",
                    body: {
                        currentPassword: formData.get("currentPassword"),
                        newPassword,
                    },
                });
                form.reset();
                showToast("Şifren başarıyla güncellendi.");
            } catch (error) {
                $("#password-error").textContent = error.message;
            } finally {
                submit.disabled = false;
            }
        });
        return;
    }

    accountContent.innerHTML = '<p>Hesap bilgileri yükleniyor...</p>';
    accountDialog.showModal();
    try {
        const { account, attempts } = await accountApi("account");
        renderAccount(account, attempts);
    } catch (error) {
        accountContent.innerHTML = `<p class="form-error" role="alert">${escapeHtml(error.message)}</p>`;
    }
}

$("#account-avatar").textContent = Array.from($("#account-menu-name").textContent.trim())[0]?.toLocaleUpperCase("tr-TR") || "";
$("#account-button").addEventListener("click", () => {
    const menu = $("#account-menu");
    const willOpen = menu.hidden;
    menu.hidden = !willOpen;
    $("#account-button").setAttribute("aria-expanded", String(willOpen));
});
$("#account-menu").querySelectorAll("[data-account-view]").forEach((button) => {
    button.addEventListener("click", () => openAccountView(button.dataset.accountView));
});
$("#account-back").addEventListener("click", () => {
    $("#account-dialog").close();
    window.setTimeout(() => {
        $("#account-menu").hidden = false;
        $("#account-button").setAttribute("aria-expanded", "true");
    }, 0);
});
$("#logout-button").addEventListener("click", async () => {
    try {
        await accountApi("logout", { method: "POST", body: {} });
        window.location.reload();
    } catch (error) {
        showToast(error.message);
    }
});
document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
});
$("#account-dialog").addEventListener("click", (event) => {
    if (event.target === $("#account-dialog")) $("#account-dialog").close();
});
$("#account-dialog").addEventListener("close", closeAccountMenu);
document.addEventListener("click", (event) => {
    if (!$("#account-control").contains(event.target)) closeAccountMenu();
});

function formatDuration(seconds) {
    const total = Number(seconds) || 0;
    if (total < 60) return `${total} sn`;
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remainder = total % 60;
    if (hours) return `${hours} sa ${minutes} dk`;
    return remainder ? `${minutes} dk ${remainder} sn` : `${minutes} dk`;
}

function formatRewardDate(value) {
    const date = new Date(String(value).replace(" ", "T"));
    return Number.isNaN(date.getTime())
        ? escapeHtml(value)
        : new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(date);
}

function renderProgress(lessons, rewards) {
    const totalSeconds = lessons.reduce((sum, lesson) => sum + Number(lesson.video_seconds), 0);
    const totalQuestions = lessons.reduce((sum, lesson) => sum + Number(lesson.questions_solved), 0);
    const startedTopics = lessons.filter((lesson) => Number(lesson.video_seconds) > 0 || Number(lesson.questions_solved) > 0).length;
    const levelProgress = Math.round((Number(rewards.xp_in_level) / 100) * 100);
    const rewardNames = { quiz: "Konu sınavı", checkpoint: "Kısa alıştırma", video: "Video tamamlandı" };
    const courses = new Map();
    lessons.forEach((lesson) => {
        if (!courses.has(lesson.course_id)) courses.set(lesson.course_id, { ...lesson, lessons: [] });
        courses.get(lesson.course_id).lessons.push(lesson);
    });

    content.innerHTML = `
        <section class="xp-panel" aria-label="Puan ve seviye">
            <div class="xp-level-badge" aria-hidden="true">${Number(rewards.level)}</div>
            <div class="xp-level-content">
                <div class="eyebrow">ÖĞRENME PUANLARIN</div>
                <h2>Seviye ${Number(rewards.level)} · ${escapeHtml(rewards.level_name)}</h2>
                <div class="xp-progress-track" role="progressbar" aria-label="Sonraki seviyeye ilerleme" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${levelProgress}">
                    <span style="width: ${levelProgress}%"></span>
                </div>
                <p>${Number(rewards.xp_in_level)} / 100 XP · Sonraki seviyeye ${Number(rewards.xp_to_next_level)} XP</p>
            </div>
            <strong class="xp-total">${Number(rewards.total_xp)}<small> toplam XP</small></strong>
        </section>
        <section class="xp-history" aria-labelledby="xp-history-title">
            <h2 id="xp-history-title">Son kazandığın puanlar</h2>
            ${rewards.recent_events.length ? `
                <ul>${rewards.recent_events.map((event) => `
                    <li><span><strong>${escapeHtml(rewardNames[event.event_type] || "Öğrenme ödülü")}</strong><small>${formatRewardDate(event.created_at)}</small></span><strong>+${Number(event.points)} XP</strong></li>
                `).join("")}</ul>
            ` : '<p>İlk XP puanlarını kazanmak için bir alıştırmayı tamamla veya konu sınavı çöz.</p>'}
        </section>
        <section class="progress-summary" aria-label="Genel ilerleme">
            <article class="progress-stat"><span>Toplam video süresi</span><strong>${formatDuration(totalSeconds)}</strong><small>Tüm konu videoların</small></article>
            <article class="progress-stat"><span>Çözülen soru</span><strong>${totalQuestions}</strong><small>Tamamladığın konu sınavları</small></article>
            <article class="progress-stat"><span>Başlanan konu</span><strong>${startedTopics} / ${lessons.length}</strong><small>İlerlemen olan konular</small></article>
        </section>
        ${startedTopics === 0 ? '<p class="progress-hint">Henüz ilerleme kaydın yok. Bir ders videosu izle veya konu sınavını tamamla; ilerlemen burada görünür.</p>' : ""}
        <div class="progress-course-list">
            ${Array.from(courses.values()).map((course) => `
                <section class="progress-course">
                    <div class="progress-course-heading">
                        <span class="course-card-icon ${escapeHtml(course.course_color)}">${escapeHtml(course.course_icon)}</span>
                        <div><div class="eyebrow">${escapeHtml(course.category || "DERS")}</div><h2>${escapeHtml(course.course_title)}</h2></div>
                    </div>
                    <div class="progress-topic-grid">
                        ${course.lessons.map((lesson) => `
                            <article class="progress-topic">
                                <h3>${escapeHtml(lesson.lesson_title)}</h3>
                                <div class="progress-topic-metrics">
                                    <div><span class="progress-metric-icon" aria-hidden="true">▶</span><span><small>Video izleme süresi</small><strong>${formatDuration(lesson.video_seconds)}</strong></span></div>
                                    <div><span class="progress-metric-icon progress-question-icon" aria-hidden="true">✓</span><span><small>Çözülen soru</small><strong>${Number(lesson.questions_solved)}</strong></span></div>
                                </div>
                            </article>`).join("")}
                    </div>
                </section>`).join("")}
        </div>`;
}

fetch("progress.php?action=progress")
    .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "İlerleme bilgileri yüklenemedi.");
        renderProgress(payload.lessons, payload.rewards);
    })
    .catch((error) => {
        content.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
    });
