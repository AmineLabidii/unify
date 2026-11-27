import { useEffect } from 'react';

/**
 * The browser parts nobody draws (focus rings, selection, caret, scrollbars, tap highlight)
 * still carry the palette. Colours come from the CSS variables set by ThemeProvider.
 */
const css = `
html, body { height: 100%; }
body {
  margin: 0;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
  -webkit-tap-highlight-color: transparent;
}
::selection { background: rgb(var(--c-primary-soft)); color: rgb(var(--c-on-primary-soft)); }
input, textarea { caret-color: rgb(var(--c-primary)); }
input::placeholder, textarea::placeholder { color: rgb(var(--c-ink-3)); opacity: 1; }
:focus { outline: none; }
:focus-visible {
  outline: 2px solid rgb(var(--c-primary));
  outline-offset: 3px;
  border-radius: 12px;
}
* { scrollbar-width: thin; scrollbar-color: rgb(var(--c-outline) / 0.6) transparent; }
*::-webkit-scrollbar { width: 10px; height: 10px; }
*::-webkit-scrollbar-thumb {
  background: rgb(var(--c-outline) / 0.5);
  border-radius: 999px;
  border: 3px solid transparent;
  background-clip: padding-box;
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
}
`;

export function WebStyles() {
  useEffect(() => {
    const id = 'unify-web-styles';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = css;
    document.head.appendChild(style);
  }, []);
  return null;
}
