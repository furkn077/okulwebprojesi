const topicPage = document.querySelector("#topic-page");
const lessonId = Number(topicPage.dataset.lessonId);
const isAuthenticated = topicPage.dataset.authenticated === "true";
const quizArea = document.querySelector("#topic-quiz-area");
const quizButton = document.querySelector("#start-topic-quiz");
const checkpointForm = document.querySelector("#topic-checkpoint");
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);
let videoTracking = null;
let youtubeApiPromise = null;
let celebrationTimer = null;

function toast(message) {
    const element = document.querySelector("#toast");
    element.textContent = message;
    element.classList.add("visible");
    window.setTimeout(() => element.classList.remove("visible"), 3000);
}

async function api(action, options = {}) {
    const response = await fetch(`topic.php?action=${encodeURIComponent(action)}${options.query || ""}`, {
        method: options.method || "GET",
        headers: options.body ? { "Content-Type": "application/json" } : {},
        body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "İstek tamamlanamadı.");
    return payload;
}

function celebrateXp(points) {
    if (points <= 0) return;
    const celebration = document.querySelector("#xp-celebration");
    celebration.querySelector(".xp-celebration-amount").textContent = `+${Number(points)} XP kazandın!`;
    celebration.hidden = false;
    celebration.classList.remove("is-visible");
    void celebration.offsetWidth;
    celebration.classList.add("is-visible");
    window.clearTimeout(celebrationTimer);
    celebrationTimer = window.setTimeout(() => {
        celebration.classList.remove("is-visible");
        celebration.hidden = true;
    }, 1900);
}

if (isAuthenticated) {
    checkpointForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const selected = checkpointForm.querySelector('input[type="radio"]:checked');
        if (!selected) return;

        const submit = checkpointForm.querySelector('button[type="submit"]');
        const nextButton = checkpointForm.querySelector("[data-new-checkpoint]");
        const feedback = checkpointForm.querySelector(".checkpoint-feedback");
        submit.disabled = true;
        feedback.textContent = "";
        try {
            const result = await api("complete-checkpoint", {
                method: "POST",
                body: {
                    attemptId: checkpointForm.dataset.attemptId,
                    selectedOption: Number(selected.value),
                },
            });
            feedback.classList.toggle("is-correct", result.correct);
            feedback.classList.toggle("is-incorrect", !result.correct);
            feedback.textContent = result.correct
                ? `${result.explanation} ${result.xpAwarded ? `+${result.xpAwarded} XP kazandın.` : "Bugünkü alıştırma XP sınırına ulaştı."}`
                : `Doğru yanıt: ${result.correctAnswer}. ${result.explanation}`;
            if (result.correct) {
                celebrateXp(result.xpAwarded);
            }
            checkpointForm.querySelector("fieldset").disabled = true;
            submit.hidden = true;
            nextButton.hidden = false;
        } catch (error) {
            feedback.classList.add("is-incorrect");
            feedback.textContent = error.message;
            submit.disabled = false;
        } finally {
            if (nextButton.hidden) submit.disabled = false;
        }
    });

    checkpointForm.querySelector("[data-new-checkpoint]").addEventListener("click", loadCheckpoint);
    loadCheckpoint();
    quizButton.addEventListener("click", () => startQuiz());
}

async function loadCheckpoint() {
    const fieldset = checkpointForm.querySelector("fieldset");
    const submit = checkpointForm.querySelector('button[type="submit"]');
    const nextButton = checkpointForm.querySelector("[data-new-checkpoint]");
    const feedback = checkpointForm.querySelector(".checkpoint-feedback");
    fieldset.disabled = true;
    submit.disabled = true;
    submit.hidden = false;
    nextButton.hidden = true;
    feedback.textContent = "";
    feedback.classList.remove("is-correct", "is-incorrect");

    try {
        const { attemptId, question } = await api("checkpoint", {
            query: `&lessonId=${encodeURIComponent(lessonId)}`,
        });
        checkpointForm.dataset.attemptId = attemptId;
        fieldset.innerHTML = `
            <legend>${escapeHtml(question.prompt)}</legend>
            ${question.options.map((option, optionIndex) => `
                <label class="quiz-option">
                    <input type="radio" name="checkpoint-answer" value="${optionIndex}" required>
                    <span>${escapeHtml(option)}</span>
                </label>`).join("")}`;
        fieldset.disabled = false;
        submit.disabled = false;
    } catch (error) {
        fieldset.innerHTML = "<legend>Alıştırma sorusu yüklenemedi.</legend>";
        feedback.classList.add("is-incorrect");
        feedback.textContent = error.message;
        nextButton.hidden = false;
    }
}

async function startQuiz(questionIds = null) {
    quizButton.disabled = true;
    quizArea.innerHTML = '<p class="empty-state">Sorular hazırlanıyor...</p>';
    try {
        const retryQuery = questionIds
            ? `&questionIds=${encodeURIComponent(questionIds.join(","))}`
            : "";
        const { attemptId, questions } = await api("quiz", {
            query: `&lessonId=${encodeURIComponent(lessonId)}${retryQuery}`,
        });
        renderQuiz(attemptId, questions);
        quizArea.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
        quizArea.innerHTML = `<p class="form-error" role="alert">${escapeHtml(error.message)}</p>`;
    } finally {
        quizButton.disabled = false;
    }
}

function renderQuiz(attemptId, questions) {
    quizArea.innerHTML = `
        <form id="topic-quiz-form" class="topic-quiz-form">
            <div class="eyebrow">KONU SORULARI · ${questions.length} SORU</div>
            ${questions.map((question, index) => `
                <fieldset class="quiz-question">
                    <legend>${index + 1}. ${escapeHtml(question.prompt)}</legend>
                    <span class="quiz-difficulty difficulty-${escapeHtml(question.difficulty)}">${question.difficulty === "easy" ? "Temel" : question.difficulty === "hard" ? "İleri" : "Orta"}</span>
                    ${question.options.map((option, optionIndex) => `
                        <label class="quiz-option">
                            <input type="radio" name="question-${Number(question.id)}" value="${optionIndex}">
                            <span>${escapeHtml(option)}</span>
                        </label>`).join("")}
                    <button class="button button-quiet quiz-skip-button" type="button" data-skip-question="${index}">Bu soruyu geç</button>
                </fieldset>`).join("")}
            <p class="quiz-skip-hint">Boş bıraktığın sorular yanlış sayılır; sınav puanın tüm sorular üzerinden hesaplanır.</p>
            <button class="button button-dark button-full" type="submit">Sınavı tamamla <span aria-hidden="true">↗</span></button>
        </form>`;

    quizArea.querySelectorAll("[data-skip-question]").forEach((button) => {
        button.addEventListener("click", () => {
            const fieldsets = [...quizArea.querySelectorAll(".quiz-question")];
            const currentIndex = Number(button.dataset.skipQuestion);
            fieldsets[currentIndex].querySelectorAll('input[type="radio"]').forEach((input) => {
                input.checked = false;
            });
            const nextQuestion = fieldsets[currentIndex + 1];
            if (nextQuestion) {
                nextQuestion.querySelector('input[type="radio"]').focus();
                nextQuestion.scrollIntoView({ behavior: "smooth", block: "center" });
            } else {
                quizArea.querySelector('#topic-quiz-form button[type="submit"]').focus();
            }
        });
    });

    quizArea.querySelector("#topic-quiz-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const submit = form.querySelector('button[type="submit"]');
        const answers = {};
        questions.forEach((question) => {
            const answer = form.querySelector(`input[name="question-${Number(question.id)}"]:checked`);
            if (answer) answers[question.id] = Number(answer.value);
        });

        submit.disabled = true;
        try {
            const result = await api("submit-quiz", {
                method: "POST",
                body: { attemptId, answers },
            });
            celebrateXp(result.xpAwarded);
            renderQuizResult(result, questions);
        } catch (error) {
            toast(error.message);
            submit.disabled = false;
        }
    });
}

function renderQuizResult(result, questions) {
    const missedQuestionIds = result.results.filter((item) => !item.correct).map((item) => item.questionId);
    const review = result.results.map((item) => {
        const question = questions.find((entry) => Number(entry.id) === item.questionId);
        const selectedAnswer = item.selectedOption === null
            ? "Boş bırakıldı"
            : escapeHtml(question.options[item.selectedOption]);
        const answerClass = item.selectedOption === null
            ? "is-skipped"
            : item.correct
                ? "is-correct"
                : "is-incorrect";
        return `
            <article class="quiz-review-item ${answerClass}">
                <h3>${escapeHtml(question.prompt)}</h3>
                <p><strong>Senin yanıtın:</strong> <span class="quiz-selected-answer ${answerClass}">${selectedAnswer}</span></p>
                ${item.correct ? "" : `<p><strong>Doğru yanıt:</strong> ${escapeHtml(item.correctAnswer)}</p>`}
                <p class="quiz-review-explanation">${escapeHtml(item.explanation)}</p>
            </article>`;
    }).join("");

    quizArea.innerHTML = `
        <div class="topic-quiz-result">
            <div class="eyebrow">SINAV SONUCUN</div>
            <div class="quiz-score">${result.score}<span> / 100</span></div>
            <h2>${result.correct} / ${result.total} doğru cevap</h2>
            <p>${result.skipped} soru boş bırakıldı; ${result.answered} soru yanıtlandı.</p>
            <p>${result.score >= 70 ? "Harika iş çıkardın, böyle devam et!" : "Yanlışlarını incele ve eksik konularını pekiştir."}</p>
            <p class="quiz-xp-feedback">${result.xpAwarded > 0
                ? `+${result.xpAwarded} XP kazandın.`
                : result.answered === 0
                    ? "Soru yanıtlamadığın için XP kazanmadın."
                    : "Bu konu için bugün daha fazla sınav XP'si kazanamazsın."}</p>
            <section class="quiz-review" aria-label="Yanıtların ve açıklamalar">
                <h3>Yanıtlarını incele</h3>${review}
            </section>
            <div class="quiz-result-actions">
                ${missedQuestionIds.length ? '<button class="button button-light" type="button" data-retry-missed>Yanlışları tekrar çöz</button>' : ""}
                <button class="button button-dark" type="button" data-new-quiz>Yeni sorularla tekrar çöz</button>
            </div>
        </div>`;

    const retryMissed = quizArea.querySelector("[data-retry-missed]");
    if (retryMissed) retryMissed.addEventListener("click", () => startQuiz(missedQuestionIds));
    quizArea.querySelector("[data-new-quiz]").addEventListener("click", () => startQuiz());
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

function startVideoTracking() {
    const iframe = document.querySelector("#topic-video");
    if (!iframe) return;

    const notes = document.querySelector(".topic-notes");
    videoTracking = {
        iframe,
        notes,
        player: null,
        seconds: 0,
        durationSeconds: 0,
        sessionToken: null,
        active: false,
        timer: null,
        flushPromise: null,
        completionRequested: false,
    };
    initializeVideoTracking(videoTracking);
    notes.addEventListener("toggle", () => {
        if (notes.open) {
            if (videoTracking.player) {
                videoTracking.player.pauseVideo();
            } else if (iframe.contentWindow) {
                iframe.contentWindow.postMessage(
                    JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
                    "https://www.youtube-nocookie.com",
                );
            }
            pauseVideoTracking();
        }
    });
}

function initializeVideoTracking(tracking) {
    loadYouTubeIframeApi().then((youtube) => {
        if (videoTracking !== tracking || !tracking.iframe.isConnected) return;
        tracking.player = new youtube.Player(tracking.iframe, {
            events: {
                onReady: async (event) => {
                    tracking.durationSeconds = Math.floor(event.target.getDuration());
                    if (!isAuthenticated || tracking.durationSeconds < 1) return;
                    try {
                        const result = await api("start-video", {
                            method: "POST",
                            body: { lessonId, durationSeconds: tracking.durationSeconds },
                        });
                        if (videoTracking === tracking) tracking.sessionToken = result.sessionToken;
                    } catch (error) {
                        if (videoTracking === tracking) toast(error.message);
                    }
                },
                onStateChange: (event) => {
                    tracking.active = event.data === youtube.PlayerState.PLAYING;
                    if (tracking.active) {
                        if (isAuthenticated && !tracking.timer) {
                            tracking.timer = window.setInterval(() => {
                                if (tracking.active && !document.hidden && !tracking.notes.open) {
                                    tracking.seconds++;
                                    if (tracking.seconds >= 15) flushVideoProgress(tracking);
                                }
                            }, 1000);
                        }
                    } else if (event.data === youtube.PlayerState.ENDED) {
                        window.clearInterval(tracking.timer);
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
    }).catch((error) => toast(error.message));
}

function pauseVideoTracking() {
    if (!videoTracking) return;
    videoTracking.active = false;
    flushVideoProgress(videoTracking);
}

async function flushVideoProgress(tracking) {
    if (!tracking || !isAuthenticated || tracking.seconds < 1) return;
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
                        lessonId,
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
        celebrateXp(result.xpAwarded);
        toast(result.xpAwarded > 0
            ? `Ders videosunu tamamladın! +${result.xpAwarded} XP kazandın.`
            : "Ders videosunu tamamladın; bu konu için bugünkü video XP sınırına ulaştı.");
    } catch (error) {
        toast(error.message);
    }
}

window.addEventListener("pagehide", () => {
    const tracking = videoTracking;
    if (!tracking || tracking.seconds < 1) return;
    tracking.active = false;
    window.clearInterval(tracking.timer);

    const url = new URL("topic.php?action=track-video", window.location.href);
    const body = JSON.stringify({
        lessonId,
        seconds: tracking.seconds,
        ...(tracking.sessionToken ? { sessionToken: tracking.sessionToken } : {}),
    });
    navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
});

startVideoTracking();
