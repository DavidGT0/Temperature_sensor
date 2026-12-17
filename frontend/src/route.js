// The app has a front page and two inner pages. The hash keeps them in browser history, so Android's back gesture works.
const PAGES = new Set(['alerts', 'settings']);

export function parseRoute(hash) {
    const page = String(hash || '').replace(/^#/, '');
    return PAGES.has(page) ? page : 'home';
}
