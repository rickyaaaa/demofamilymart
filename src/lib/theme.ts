export type ThemePreference = 'light' | 'dark' | 'system';
export type Theme = 'light' | 'dark';
export const themeStorageKey = 'fm-theme';

// Staff pages follow the chosen theme. The customer portal, cashier and launcher always stay light.
export const themedPaths = /^\/(dashboard|login|forgot-password|reset-password)(\/|$)/;

// Runs before the first paint so a dark preference never flashes a light page.
export const themeScript = `(function(){try{if(!${themedPaths}.test(location.pathname))return;var t=localStorage.getItem('${themeStorageKey}');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}})();`;
