/**
 * Returns an inline script string that reads the stored theme preference
 * and applies the correct class to <html> before first paint.
 * Injected as a dangerouslySetInnerHTML <script> in layout.tsx.
 */
export const themeScript = `
(function(){
  try {
    var stored = localStorage.getItem('pc-theme');
    var preferred = stored === 'dark' || stored === 'light'
      ? stored
      : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    if (preferred === 'dark') {
      document.documentElement.classList.add('dark');
    }
  } catch(e) {}
})();
`.trim();
