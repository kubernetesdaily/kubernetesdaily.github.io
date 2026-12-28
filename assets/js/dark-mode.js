const darkModeToggleContainer = document.getElementById(
    'dark-mode-toggle-container'
)
const darkModeToggleInput = document.getElementById('dark-mode-toggle')

// Legacy Phoenix-only toggle handler; #theme-toggle is owned by kubedaily-site.js
// so static exports and Phoenix dev mode share a single listener without double-toggling.
function setDarkMode(on) {
    const sunIcon = document.getElementById('sun-icon')
    const moonIcon = document.getElementById('moon-icon')

    if (on) {
        if (darkModeToggleInput) darkModeToggleInput.checked = true
        document.documentElement.classList.add('dark')
        if (sunIcon) sunIcon.classList.add('hidden')
        if (moonIcon) moonIcon.classList.remove('hidden')
    } else {
        if (darkModeToggleInput) darkModeToggleInput.checked = false
        document.documentElement.classList.remove('dark')
        if (moonIcon) moonIcon.classList.add('hidden')
        if (sunIcon) sunIcon.classList.remove('hidden')
    }
}

if (darkModeToggleContainer && darkModeToggleInput) {
    const hasModernToggle = Boolean(document.getElementById('theme-toggle'))
    if (!hasModernToggle) {
        let saved = null
        try {
            saved = localStorage.getItem('theme')
        } catch {}
        const userPrefersDarkMode =
            window.matchMedia &&
            window.matchMedia('(prefers-color-scheme: dark)').matches
        setDarkMode(saved ? saved === 'dark' : userPrefersDarkMode || document.documentElement.classList.contains('dark'))
    }

    darkModeToggleContainer.addEventListener('click', function () {
        const nextDark = !darkModeToggleInput.checked
        try {
            localStorage.setItem('theme', nextDark ? 'dark' : 'light')
        } catch {}
        setDarkMode(nextDark)
    })
}

setTimeout(() => {
    document.body.classList.remove('preload')
}, 200)
