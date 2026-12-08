const state = { user: null, courses: [], authMode: "register" };
const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

async function api(action, options = {}) {
    const response = await fetch(`?action=${encodeURIComponent(action)}${options.query || ""}`, {
        method: options.method || "GET",
        headers: options.body ? { "Content-Type": "application/json" } : {},
        body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "İstek tamamlanamadı.");
    return payload;
}

function toast(message) {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("visible");
    window.setTimeout(() => element.classList.remove("visible"), 3000);
}

function updateHeader() {
    $("#user-name").hidden = !state.user;
    $("#user-name").textContent = state.user ? `Merhaba, ${state.user.name.split(" ")[0]}` : "";
    $("#account-control").hidden = !state.user;
    $("#progress-link").hidden = !state.user;
    $("#account-menu-name").textContent = state.user ? state.user.name : "";
    $("#account-avatar").textContent = state.user ? state.user.name.trim().charAt(0).toLocaleUpperCase("tr-TR") : "";
    $("#login-button").hidden = Boolean(state.user);
    $("#register-button").hidden = Boolean(state.user);
    if (!state.user) closeAccountMenu();
}

function renderCourses() {
    const list = $("#course-list");
    if (!state.courses.length) {
        list.innerHTML = '<div class="empty-state">Henüz ders eklenmemiş.</div>';
        return;
    }
    list.innerHTML = state.courses.map((course) => `
        <article class="course-card">
            <div class="course-card-top"><span class="course-category">${escapeHtml(course.category)}</span><span class="course-card-icon ${escapeHtml(course.color)}">${escapeHtml(course.icon)}</span></div>
            <h3>${escapeHtml(course.title)}</h3>
            <p>${escapeHtml(course.description)}</p>
            <div class="course-card-footer"><span>${Number(course.lesson_count)} konu</span><button class="course-link" type="button" data-course="${Number(course.id)}">Dersi keşfet <span aria-hidden="true">↗</span></button></div>
        </article>`).join("");
    list.querySelectorAll("[data-course]").forEach((button) => button.addEventListener("click", () => openCourse(button.dataset.course)));
}

function openDialog(dialog) {
    if (!dialog.open) dialog.showModal();
}

function setAuthMode(mode) {
    state.authMode = mode;
    const isRegister = mode === "register";
    $("#auth-title").textContent = isRegister ? "Hesabını oluştur" : "Tekrar hoş geldin.";
    $("#auth-description").textContent = isRegister
        ? "Derslerini kaydet, sınavlarını çöz ve öğrenme yolculuğunu takip et."
        : "Öğrenme yolculuğuna kaldığın yerden devam et.";
    $("#name-field").hidden = !isRegister;
    $("#name-field").querySelector("input").required = isRegister;
    $("#auth-form [name=password]").autocomplete = isRegister ? "new-password" : "current-password";
    $("#auth-submit").innerHTML = isRegister ? 'Ücretsiz kayıt ol <span aria-hidden="true">↗</span>' : 'Giriş yap <span aria-hidden="true">↗</span>';
    $("#switch-copy").textContent = isRegister ? "Zaten hesabın var mı?" : "Henüz hesabın yok mu?";
    $("#switch-auth").textContent = isRegister ? "Giriş yap" : "Ücretsiz kayıt ol";
    $("#auth-error").textContent = "";
    $("#auth-form").reset();
}

function openAuth(mode) {
    setAuthMode(mode);
    openDialog($("#auth-dialog"));
}

function formatAccountDate(value) {
    const date = new Date(String(value).replace(" ", "T"));
    return Number.isNaN(date.getTime())
        ? escapeHtml(value)
        : new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(date);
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

function openAccountMenu() {
    const menu = $("#account-menu");
    const button = $("#account-button");
    const willOpen = menu.hidden;
    menu.hidden = !willOpen;
    button.setAttribute("aria-expanded", String(willOpen));
}

function closeAccountMenu() {
    const menu = $("#account-menu");
    const button = $("#account-button");
    if (!menu || !button) return;
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
}

async function openAccountView(view) {
    closeAccountMenu();
    const content = $("#account-content");
    if (view === "settings") {
        content.innerHTML = `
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
        const nameParts = state.user.name.trim().split(/\s+/);
        accountForm.elements.firstName.value = nameParts.shift() || "";
        accountForm.elements.lastName.value = nameParts.join(" ");
        const accountSubmit = accountForm.querySelector('button[type="submit"]');
        (async () => {
            try {
                const { account } = await api("account");
                if (!accountForm.isConnected) return;
                const savedNameParts = account.name.trim().split(/\s+/);
                accountForm.elements.firstName.value = savedNameParts.shift() || "";
                accountForm.elements.lastName.value = savedNameParts.join(" ");
                accountForm.elements.email.value = account.email;
                accountSubmit.disabled = false;
            } catch (error) {
                if (accountForm.isConnected) $("#profile-error").textContent = error.message;
            }
        })();
        accountForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const submit = accountForm.querySelector('button[type="submit"]');
            submit.disabled = true;
            $("#profile-error").textContent = "";
            try {
                const { user } = await api("update-account", {
                    method: "POST",
                    body: {
                        name: [accountForm.elements.firstName.value, accountForm.elements.lastName.value]
                            .map((part) => part.trim())
                            .filter(Boolean)
                            .join(" "),
                        email: accountForm.elements.email.value.trim(),
                    },
                });
                state.user = user;
                updateHeader();
                toast("Profil bilgilerin güncellendi.");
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
                await api("change-password", {
                    method: "POST",
                    body: {
                        currentPassword: formData.get("currentPassword"),
                        newPassword,
                    },
                });
                form.reset();
                toast("Şifren başarıyla güncellendi.");
            } catch (error) {
                $("#password-error").textContent = error.message;
            } finally {
                submit.disabled = false;
            }
        });
        openDialog($("#account-dialog"));
        return;
    }

    content.innerHTML = '<p>Hesap bilgileri yükleniyor...</p>';
    openDialog($("#account-dialog"));
    try {
        const { account, attempts } = await api("account");
        renderAccount(account, attempts);
    } catch (error) {
        content.innerHTML = `<p class="form-error" role="alert">${escapeHtml(error.message)}</p>`;
    }
}

function renderLesson(course) {
    $("#lesson-content").innerHTML = `
        <div class="eyebrow">${escapeHtml(course.category)}</div>
        <h2>${escapeHtml(course.title)}</h2>
        <p>${escapeHtml(course.description)}</p>
        ${course.lessons.map((lesson, index) => `
            <article class="lesson-item lesson-topic-row">
                <div class="lesson-number">${index + 1}</div>
                <div class="lesson-body"><h3>${escapeHtml(lesson.title)}</h3><span>${Number(lesson.duration_minutes)} dk konu anlatımı</span></div>
                <a class="button button-dark lesson-topic-link" href="topic.php?lessonId=${Number(lesson.id)}">Konuyu aç <span aria-hidden="true">↗</span></a>
            </article>`).join("")}
        ${course.lessons.length ? "" : '<p class="empty-state">Bu ders için henüz konu eklenmemiş.</p>'}`;
}

function openLessonVideo(lesson) {
    const video = lessonVideos[lesson.title];
    if (!video) {
        toast("Bu konu için henüz video seçilmedi.");
        return;
    }

    const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
    $("#lesson-video-content").innerHTML = `
        <div class="eyebrow">DERS VİDEOSU</div>
        <h2>${escapeHtml(lesson.title)}</h2>
        <div class="lesson-video-player">
            <iframe
                src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}?rel=0&amp;enablejsapi=1&amp;origin=${encodeURIComponent(window.location.origin)}"
                title="${escapeHtml(video.title)}"
                loading="lazy"
                referrerpolicy="strict-origin-when-cross-origin"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen></iframe>
        </div>
        <p class="lesson-video-source">${escapeHtml(video.title)} · ${escapeHtml(video.channel)}
            <a href="${watchUrl}" target="_blank" rel="noopener noreferrer">YouTube'da aç ↗</a>
        </p>
        <details class="lesson-notes">
            <summary>Yazılı konu notlarını göster</summary>
            <p>${escapeHtml(lesson.content)}</p>
        </details>`;
    const player = $("#lesson-video-content iframe");
    const notes = $("#lesson-video-content .lesson-notes");
    startVideoTracking(lesson.id, player, notes);
    notes.addEventListener("toggle", () => {
        if (notes.open && player.isConnected && player.contentWindow) {
            player.contentWindow.postMessage(
                JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
                "https://www.youtube-nocookie.com",
            );
            pauseVideoTracking();
        }
    });
    openDialog($("#lesson-video-dialog"));
}

function loadYouTubeIframeApi() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (youtubeApiPromise) return youtubeApiPromise;

    youtubeApiPromise = new Promise((resolve, reject) => {
        window.onYouTubeIframeAPIReady = () => resolve(window.YT);
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.onerror = () => reject(new Error("YouTube oynatıcısı yüklenemedi; video süresi kaydedilemeyecek."));
        document.head.appendChild(script);
    });
    return youtubeApiPromise;
}

function startVideoTracking(lessonId, iframe, notes) {
    videoTracking = {
        lessonId: Number(lessonId),
        iframe,
        notes,
        player: null,
        seconds: 0,
        watchedSeconds: 0,
        durationSeconds: 0,
        sessionToken: null,
        active: false,
        timer: null,
        flushPromise: null,
        initializing: false,
        completionRequested: false,
    };
    initializeVideoTracking(videoTracking);
}

function initializeVideoTracking(tracking) {
    if (!state.user || tracking.initializing || tracking.player) return;
    tracking.initializing = true;
    const iframe = tracking.iframe;
    loadYouTubeIframeApi().then((youtube) => {
        if (videoTracking !== tracking || !iframe.isConnected || !$("#lesson-video-dialog").open) return;
        tracking.player = new youtube.Player(iframe, {
            events: {
                onReady: async (event) => {
                    tracking.durationSeconds = Math.floor(event.target.getDuration());
                    if (tracking.durationSeconds < 1) return;
                    try {
                        const result = await api("start-video", {
                            method: "POST",
                            body: { lessonId: tracking.lessonId, durationSeconds: tracking.durationSeconds },
                        });
                        if (videoTracking === tracking) tracking.sessionToken = result.sessionToken;
                    } catch (error) {
                        if (videoTracking === tracking) toast(error.message);
                    }
                },
                onStateChange: (event) => {
                    tracking.active = event.data === youtube.PlayerState.PLAYING;
                    if (tracking.active) {
                        if (!tracking.timer) {
                            tracking.timer = window.setInterval(() => {
                                if (state.user && tracking.active && !document.hidden && !tracking.notes.open && $("#lesson-video-dialog").open) {
                                    tracking.seconds++;
                                    tracking.watchedSeconds++;
                                    if (tracking.seconds >= 15) flushVideoProgress(tracking);
                                }
                            }, 1000);
                        }
                    } else if (event.data === youtube.PlayerState.ENDED) {
                        if (tracking.timer) window.clearInterval(tracking.timer);
                        tracking.timer = null;
                        if (!tracking.completionRequested) {
                            tracking.completionRequested = true;
                            finishVideoTracking(tracking);
                        }
                    } else {
                        flushVideoProgress(tracking);
                    }
                },
            },
        });
        tracking.initializing = false;
    }).catch((error) => {
        tracking.initializing = false;
        if (videoTracking === tracking) toast(error.message);
    });
}

function pauseVideoTracking() {
    if (!videoTracking) return;
    videoTracking.active = false;
    flushVideoProgress(videoTracking);
}

async function flushVideoProgress(tracking) {
    if (!tracking || !state.user || tracking.seconds < 1) return;
    if (tracking.flushPromise) {
        await tracking.flushPromise;
        if (tracking.seconds > 0) await flushVideoProgress(tracking);
        return;
    }

    tracking.flushPromise = (async () => {
        while (tracking.seconds > 0) {
            const seconds = Math.min(tracking.seconds, 120);
            tracking.seconds -= seconds;
            try {
                await api("track-video", {
                    method: "POST",
                    body: {
                        lessonId: tracking.lessonId,
                        seconds,
                        ...(tracking.sessionToken ? { sessionToken: tracking.sessionToken } : {}),
                    },
                });
            } catch (error) {
                tracking.seconds += seconds;
                toast(error.message);
                break;
            }
        }
    })();
    try {
        await tracking.flushPromise;
    } finally {
        tracking.flushPromise = null;
    }
}

async function finishVideoTracking(tracking) {
    tracking.active = false;
    await flushVideoProgress(tracking);
    if (!tracking.sessionToken || videoTracking !== tracking) return;
    try {
        const result = await api("complete-video", {
            method: "POST",
            body: { sessionToken: tracking.sessionToken, ended: true },
        });
        tracking.sessionToken = null;
        showXpCelebration(result.xpAwarded, "#lesson-video-dialog");
        toast(result.xpAwarded > 0
            ? `Ders videosunu tamamladın! +${result.xpAwarded} XP kazandın.`
            : "Ders videosunu tamamladın; bu konu için bugünkü video XP sınırına ulaştın.");
    } catch (error) {
        toast(error.message);
    }
}

async function openCourse(id) {
    try {
        const { course } = await api("course", { query: `&id=${encodeURIComponent(id)}` });
        renderLesson(course);
        openDialog($("#lesson-dialog"));
    } catch (error) {
        toast(error.message);
    }
}

async function openQuiz(lessonId, courseTitle, lessonTitle, questionIds = null) {
    try {
        const retryQuery = questionIds ? `&questionIds=${encodeURIComponent(questionIds.join(","))}` : "";
        const { attemptId, questions } = await api("quiz", {
            query: `&lessonId=${encodeURIComponent(lessonId)}${retryQuery}`,
        });
        const content = $("#quiz-content");
        content.innerHTML = `
            <div class="eyebrow">KONU SORULARI · ${questions.length} SORU</div><h2>${escapeHtml(courseTitle)} · ${escapeHtml(lessonTitle)}</h2>
            <form id="quiz-form">${questions.map((question, index) => `
                <fieldset class="quiz-question"><legend>${index + 1}. ${escapeHtml(question.prompt)}</legend>
                    <span class="quiz-difficulty difficulty-${escapeHtml(question.difficulty)}">${question.difficulty === "easy" ? "Temel" : question.difficulty === "hard" ? "İleri" : "Orta"}</span>
                    ${question.options.map((option, optionIndex) => `<label class="quiz-option"><input type="radio" name="question-${Number(question.id)}" value="${optionIndex}" required><span>${escapeHtml(option)}</span></label>`).join("")}
                </fieldset>`).join("")}
                <button class="button button-dark button-full" type="submit">Sınavı tamamla <span aria-hidden="true">↗</span></button>
            </form>`;
        content.querySelector("#quiz-form").addEventListener("submit", async (event) => {
            event.preventDefault();
            const answers = {};
            questions.forEach((question) => {
                const answer = content.querySelector(`input[name="question-${Number(question.id)}"]:checked`);
                if (answer) answers[question.id] = Number(answer.value);
            });
            try {
                const result = await api("submit-quiz", { method: "POST", body: { attemptId, answers } });
                showXpCelebration(result.xpAwarded, "#quiz-dialog");
                const missedQuestionIds = result.results.filter((item) => !item.correct).map((item) => item.questionId);
                const review = result.results.map((item) => {
                    const question = questions.find((entry) => Number(entry.id) === item.questionId);
                    return `
                        <article class="quiz-review-item ${item.correct ? "is-correct" : "is-incorrect"}">
                            <h3>${escapeHtml(question.prompt)}</h3>
                            <p><strong>Senin yanıtın:</strong> ${escapeHtml(question.options[item.selectedOption])}</p>
                            ${item.correct ? "" : `<p><strong>Doğru yanıt:</strong> ${escapeHtml(item.correctAnswer)}</p>`}
                            <p class="quiz-review-explanation">${escapeHtml(item.explanation)}</p>
                        </article>`;
                }).join("");
                content.innerHTML = `
                    <div class="eyebrow">SINAV SONUCUN</div>
                    <div class="quiz-score">${result.score}<span> / 100</span></div>
                    <h2>${result.correct} / ${result.total} doğru cevap</h2>
                    <p>${result.score >= 70 ? "Harika iş çıkardın, böyle devam et!" : "Yanlışlarını incele ve eksik konularını pekiştir."}</p>
                    <p class="quiz-xp-feedback">${result.xpAwarded > 0 ? `+${result.xpAwarded} XP kazandın.` : "Bu konu için bugün daha fazla sınav XP'si kazanamazsın."}</p>
                    <section class="quiz-review" aria-label="Yanıtların ve açıklamalar">
                        <h3>Yanıtlarını incele</h3>${review}
                    </section>
                    <div class="quiz-result-actions">
                        ${missedQuestionIds.length ? '<button class="button button-light" type="button" data-retry-missed>Yanlışları tekrar çöz</button>' : ""}
                        <button class="button button-dark" type="button" data-close>Öğrenmeye devam et</button>
                    </div>`;
                const retryButton = content.querySelector("[data-retry-missed]");
                retryButton?.addEventListener("click", () => openQuiz(lessonId, courseTitle, lessonTitle, missedQuestionIds));
                content.querySelector("[data-close]").addEventListener("click", () => $("#quiz-dialog").close());
            } catch (error) { toast(error.message); }
        });
        openDialog($("#quiz-dialog"));
    } catch (error) {
        toast(error.message);
    }
}

$("#login-button").addEventListener("click", () => openAuth("login"));
$("#register-button").addEventListener("click", () => openAuth("register"));
$("#hero-register").addEventListener("click", () => openAuth("register"));
$("#switch-auth").addEventListener("click", () => setAuthMode(state.authMode === "register" ? "login" : "register"));
$("#account-button").addEventListener("click", openAccountMenu);
$("#account-menu").querySelectorAll("[data-account-view]").forEach((button) => {
    button.addEventListener("click", () => openAccountView(button.dataset.accountView));
});
$("#account-back").addEventListener("click", () => {
    $("#account-dialog").close();
    window.setTimeout(openAccountMenu, 0);
});
$("#logout-button").addEventListener("click", async () => {
    try {
        await api("logout", { method: "POST", body: {} });
        state.user = null;
        updateHeader();
        toast("Hesabından güvenli bir şekilde çıkış yaptın.");
    } catch (error) { toast(error.message); }
});
document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
document.querySelectorAll("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
}));
$("#account-dialog").addEventListener("close", closeAccountMenu);
document.addEventListener("click", (event) => {
    if (!$("#account-control").contains(event.target)) closeAccountMenu();
});

$("#auth-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
        const { user } = await api(state.authMode, { method: "POST", body });
        state.user = user;
        updateHeader();
        $("#auth-dialog").close();
        const query = new URLSearchParams(window.location.search);
        if (query.get("next") === "topic" && /^\d+$/.test(query.get("lessonId") || "")) {
            window.location.href = `topic.php?lessonId=${encodeURIComponent(query.get("lessonId"))}`;
            return;
        }
        if (query.get("next") === "progress") {
            window.location.href = "progress.php";
            return;
        }
        toast(`Hoş geldin, ${user.name.split(" ")[0]}!`);
    } catch (error) {
        $("#auth-error").textContent = error.message;
    }
});

$("#ai-open").addEventListener("click", () => {
    if (!state.user) {
        openAuth("register");
        toast("AI öğretmenini kullanmak için önce ücretsiz kayıt ol.");
        return;
    }
    $("#ai-answer").hidden = true;
    openDialog($("#ai-dialog"));
    $("#ai-topic").focus();
});

$("#ai-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("#ai-submit");
    const answer = $("#ai-answer");
    button.disabled = true;
    button.textContent = "Açıklama hazırlanıyor...";
    answer.hidden = false;
    answer.textContent = "";
    try {
        const result = await api("explain", { method: "POST", body: { topic: $("#ai-topic").value.trim() } });
        answer.textContent = result.answer;
    } catch (error) {
        answer.textContent = error.message;
    } finally {
        button.disabled = false;
        button.innerHTML = 'Açıklama iste <span aria-hidden="true">↗</span>';
    }
});

api("bootstrap").then(({ user, courses }) => {
    state.user = user;
    state.courses = courses;
    updateHeader();
    renderCourses();
    const query = new URLSearchParams(window.location.search);
    if (query.get("account") === "1") {
        if (state.user) openAccountView("details");
        else openAuth("login");
    } else if (query.get("login") === "1") {
        openAuth("login");
    }
}).catch((error) => {
    $("#course-list").innerHTML = `<div class="empty-state">${escapeHtml(error.message)}<br><small>Sunucuyu ve veritabanı ayarlarını kontrol et.</small></div>`;
});
