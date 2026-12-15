
const themeButton = document.getElementById("theme-toggle");

// Load the saved theme
const savedTheme = localStorage.getItem("theme");

if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
}

if (themeButton) {
    updateThemeButton();

    themeButton.addEventListener("click", function () {
        document.body.classList.toggle("dark-mode");

        const isDark = document.body.classList.contains("dark-mode");

        localStorage.setItem("theme", isDark ? "dark" : "light");

        updateThemeButton();
    });
}

// Update the theme button text
function updateThemeButton() {
    const isDark = document.body.classList.contains("dark-mode");

    themeButton.textContent = isDark ? "Light Mode" : "Dark Mode";
}
