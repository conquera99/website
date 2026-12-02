// The site takes the visitor's system theme until they choose one in the
// header. A choice is kept in local storage and marked as `data-theme` on
// <html>; with none there is no attribute, and the palette follows the system.

export const themes = ['light', 'system', 'dark'] as const;

export type Theme = (typeof themes)[number];

const STORAGE_KEY = 'theme';

/** The page background of each theme, as `--bg` in the stylesheet. */
export const themeColors = { light: '#f5f4f1', dark: '#0b0c0e' } as const;

/**
 * For the top of the document body: it marks the stored choice the way
 * `applyTheme` does, before anything is painted, so that a returning visitor
 * never sees the other palette first. A string, as it cannot import anything.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem('${STORAGE_KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}})()`;

/** The theme in effect: the chosen one, or else the system's. */
export function readTheme(): Theme {
  const chosen = document.documentElement.dataset.theme;
  return chosen === 'light' || chosen === 'dark' ? chosen : 'system';
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  const chosen = theme === 'system' ? null : theme;

  // Storage can be refused, in private mode or when site data is blocked. The
  // theme then lasts for this visit only.
  try {
    if (chosen) localStorage.setItem(STORAGE_KEY, chosen);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to keep the choice in.
  }

  if (chosen) root.dataset.theme = chosen;
  else root.removeAttribute('data-theme');

  syncThemeColor(theme);
}

/**
 * Each theme-color tag in the document head applies while the system theme
 * matches its own. A chosen theme that differs from the system's would leave
 * what the browser paints around the page on a phone in the other colour, so
 * the tag of the chosen theme is made to apply whatever the system theme, and
 * the other never to.
 */
export function syncThemeColor(theme: Theme) {
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const scheme = meta.content === themeColors.dark ? 'dark' : 'light';
    meta.media =
      theme === 'system'
        ? `(prefers-color-scheme: ${scheme})`
        : theme === scheme
          ? 'all'
          : 'not all';
  }
}
