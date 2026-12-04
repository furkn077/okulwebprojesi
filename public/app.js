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
    $("#account-button").hidden = !state.user;
    $("#login-button").hidden = Boolean(state.user);
    $("#register-button").hidden = Boolean(state.user);
    $("#logout-button").hidden = !state.user;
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
        <div class="eyebrow">ÖĞRENME ALANIN</div>
        <h2 id="account-title">Hesabım</h2>
        <dl class="account-details">
            <div><dt>Ad soyad</dt><dd>${escapeHtml(account.name)}</dd></div>
            <div><dt>E-posta</dt><dd>${escapeHtml(account.email)}</dd></div>
            <div><dt>Üyelik tarihi</dt><dd>${formatAccountDate(account.created_at)}</dd></div>
        </dl>
        <h3 class="account-section-title">Son sınavların</h3>
        ${attemptList}`;
}

async function openAccount() {
    const content = $("#account-content");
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
            <article class="lesson-item">
                <div class="lesson-number">${index + 1}</div>
                <div><h3>${escapeHtml(lesson.title)}</h3><span>${Number(lesson.duration_minutes)} dk konu anlatımı</span><p>${escapeHtml(lesson.content)}</p></div>
            </article>`).join("")}
        <button class="button button-dark button-full" id="start-quiz" type="button">Bilgini sınavla ölç <span aria-hidden="true">↗</span></button>`;
    $("#start-quiz").addEventListener("click", () => {
        $("#lesson-dialog").close();
        if (!state.user) {
            openAuth("register");
            toast("Sınava başlamak için ücretsiz hesap oluştur.");
            return;
        }
        openQuiz(course.id, course.title);
    });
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

async function openQuiz(courseId, courseTitle) {
    try {
        const { questions } = await api("quiz", { query: `&id=${encodeURIComponent(courseId)}` });
        const content = $("#quiz-content");
        content.innerHTML = `
            <div class="eyebrow">KENDİNİ DENE</div><h2>${escapeHtml(courseTitle)} mini sınavı</h2>
            <form id="quiz-form">${questions.map((question, index) => `
                <fieldset class="quiz-question"><legend>${index + 1}. ${escapeHtml(question.prompt)}</legend>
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
                const result = await api("submit-quiz", { method: "POST", body: { courseId: Number(courseId), answers } });
                content.innerHTML = `<div class="eyebrow">SINAV SONUCUN</div><div class="quiz-score">${result.score}<span> / 100</span></div><h2>${result.correct} / ${result.total} doğru cevap</h2><p>${result.score >= 70 ? "Harika iş çıkardın, böyle devam et!" : "Bir kez daha gözden geçirip tekrar deneyebilirsin."}</p><button class="button button-dark button-full" type="button" data-close>Öğrenmeye devam et</button>`;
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
$("#account-button").addEventListener("click", openAccount);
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

$("#auth-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
        const { user } = await api(state.authMode, { method: "POST", body });
        state.user = user;
        updateHeader();
        $("#auth-dialog").close();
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
}).catch((error) => {
    $("#course-list").innerHTML = `<div class="empty-state">${escapeHtml(error.message)}<br><small>Sunucuyu ve veritabanı ayarlarını kontrol et.</small></div>`;
});
