document.addEventListener('DOMContentLoaded', () => {
    // Backward-compatible migration from legacy theme keys
    const legacyTheme = localStorage.getItem('loanguard-theme') || localStorage.getItem('theme');
    if (legacyTheme && !localStorage.getItem('scamscope-theme')) {
        localStorage.setItem('scamscope-theme', legacyTheme);
    }
    const savedTheme = localStorage.getItem('scamscope-theme') || legacyTheme || 'dark'; // Default to dark for futuristic feel
    document.documentElement.setAttribute('data-theme', savedTheme);

    // Inject theme toggle button into navbar if not present
    const navbar = document.querySelector('.navbar');
    if (navbar && !document.getElementById('themeToggle')) {
        const toggleBtn = document.createElement('button');
        toggleBtn.id = 'themeToggle';
        toggleBtn.className = 'theme-btn';
        toggleBtn.innerText = savedTheme === 'dark' ? '☀ Light Mode' : '🌙 Dark Mode';
        
        toggleBtn.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('scamscope-theme', newTheme);
            toggleBtn.innerText = newTheme === 'dark' ? '☀ Light Mode' : '🌙 Dark Mode';
        });

        navbar.appendChild(toggleBtn);
    }
});
