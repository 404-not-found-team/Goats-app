const savedTheme = localStorage.getItem('goats_theme') || 'graphite';
document.documentElement.setAttribute('data-theme', savedTheme);
