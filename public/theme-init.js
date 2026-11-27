// Apply the saved theme before first paint (kept as a file so the CSP can forbid inline scripts).
(function () {
  try {
    var t = localStorage.getItem('pm-theme');
    if (t !== 'dark' && t !== 'light') t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
