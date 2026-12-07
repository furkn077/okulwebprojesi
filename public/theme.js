const themeStorageKey = "ogrenai-theme";

function getSavedTheme() {
    try {
        return localStorage.getItem(themeStorageKey) === "dark" ? "dark" : "light";
    } catch (error) {
        console.warn("Theme preference could not be read from local storage.", error);
        return "light";
    }
}

function applyTheme(theme) {
    const isDark = theme === "dark";
    document.documentElement.dataset.theme = isDark ? "dark" : "light";

    const toggle = document.querySelector("#theme-toggle");
    if (toggle) {
        const label = isDark ? "Açık temaya geç" : "Koyu temaya geç";
        toggle.setAttribute("aria-checked", String(isDark));
        toggle.setAttribute("aria-label", label);
        toggle.querySelector(".theme-toggle-label").textContent = label;
    }

    const themeColor = document.querySelector("#theme-color");
    if (themeColor) themeColor.content = isDark ? "#171817" : "#f6f7fb";
}

applyTheme(getSavedTheme());

document.addEventListener("DOMContentLoaded", () => {
    const toggle = document.querySelector("#theme-toggle");
    if (!toggle) return;

    applyTheme(document.documentElement.dataset.theme);
    toggle.addEventListener("click", () => {
        const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        applyTheme(theme);
        try {
            localStorage.setItem(themeStorageKey, theme);
        } catch (error) {
            console.error("Theme preference could not be saved to local storage.", error);
        }
    });
});

window.addEventListener("storage", (event) => {
    if (event.key === themeStorageKey) applyTheme(event.newValue === "dark" ? "dark" : "light");
});
