// Day and night "editions". CSS reads the same values from custom properties (App.css);
// this copy is for SVG attributes (Recharts) and the browser theme-color, which can't use var().
export const THEME_CHOICES = ['auto', 'day', 'night'];
export const THEME_STORAGE_KEY = 'iot-theme';

export const PALETTE = {
    day: { paper: '#f2ede3', ink: '#141414', muted: '#4a4740', rule: '#c9c2b3', spot: '#b3261e' },
    night: { paper: '#16140f', ink: '#ebe5d6', muted: '#a59d8c', rule: '#3a362e', spot: '#ef6b61' },
};

export function resolveTheme(choice, prefersDark) {
    if (choice === 'day' || choice === 'night') return choice;
    return prefersDark ? 'night' : 'day';
}
