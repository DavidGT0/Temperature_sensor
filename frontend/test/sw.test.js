// The service worker is a classic script (public/sw.js), so load it in a sandbox with a stub `self`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const sandbox = { self: { addEventListener() {}, location: { origin: 'https://app.example' } }, URL, Response, Headers };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const { routeFor, assetUrlsFromHtml, fontUrlsFromCss } = sandbox;

const APP = 'https://app.example';
const API = 'https://api.example.onrender.com';

test('pages, app files and readable API data each get their own strategy', () => {
    assert.equal(routeFor(`${APP}/`, APP, 'GET', 'navigate'), 'page');
    assert.equal(routeFor(`${APP}/assets/index-KwO12oiX.js`, APP, 'GET', 'cors'), 'asset');
    assert.equal(routeFor(`${APP}/icons/icon-192.png`, APP, 'GET', 'no-cors'), 'asset');
    assert.equal(routeFor(`${APP}/manifest.webmanifest`, APP, 'GET', 'cors'), 'asset');
    assert.equal(routeFor(`${API}/api/status`, APP, 'GET', 'cors'), 'api');
    assert.equal(routeFor(`${API}/api/history?range=24h`, APP, 'GET', 'cors'), 'api');
    assert.equal(routeFor(`${API}/api/alerts`, APP, 'GET', 'cors'), 'api');
});

test('writes, login, the worker itself and other sites are never cached', () => {
    assert.equal(routeFor(`${API}/api/settings`, APP, 'PUT', 'cors'), null);
    assert.equal(routeFor(`${API}/api/login`, APP, 'POST', 'cors'), null);
    assert.equal(routeFor(`${API}/api/push/public-key`, APP, 'GET', 'cors'), null);
    assert.equal(routeFor(`${APP}/sw.js`, APP, 'GET', 'same-origin'), null);
    assert.equal(routeFor('https://elsewhere.example/assets/x.js', APP, 'GET', 'cors'), null);
});

test('the app shell is read from the built index.html and stylesheet', () => {
    const html = '<link rel="icon" href="/icons/icon-192.png" /><script type="module" crossorigin src="/assets/index-KwO12oiX.js"></script>'
        + '<link rel="stylesheet" crossorigin href="/assets/index-CenTcn_Q.css">';
    assert.deepEqual([...assetUrlsFromHtml(html)], ['/assets/index-KwO12oiX.js', '/assets/index-CenTcn_Q.css']);

    const css = '@font-face{src:url(/assets/heebo-hebrew-400-normal-CVTJgQVK.woff2) format("woff2"),url(/assets/heebo-hebrew-400-normal-DoqplqF9.woff) format("woff")}';
    assert.deepEqual([...fontUrlsFromCss(css)], ['/assets/heebo-hebrew-400-normal-CVTJgQVK.woff2']);
});
