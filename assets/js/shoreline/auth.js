---
---
// Shoreline auth helpers on an OCS-style Flask backend (see apiURI below).
//
// Session = the JWT cookie Flask sets on POST /api/authenticate. It is httpOnly and
// sent automatically (fetchOptions has credentials: 'include'), so "staying logged in"
// is just a matter of asking /api/id on each page load instead of hiding a form.
//
// This file deliberately does NOT use id="loginArea": the OCS theme's api/login.js
// rewrites any #loginArea on the page into a link to the CSP /login page, which is
// what kept bouncing the Shoreline header back there.

import { baseurl, pythonURI, fetchOptions } from '{{ site.baseurl }}/assets/js/api/config.js';
import { resetPreferences } from '{{ site.baseurl }}/assets/js/shoreline/preferences-store.js';
import { accountTabs, isShorelineAdmin } from '{{ site.baseurl }}/assets/js/shoreline/account-model.js';

const SURVEY_KEY = 'shoreline.survey';

// Which Flask backend to use: pythonURI from config.js. On the team's github.io site that
// is Shoreline's own backend (shoreline-api.opencodingsociety.com, Docker on the OCS server);
// on localhost it's your local Flask; anywhere else it's the OCS class backend.
export const apiURI = pythonURI;

// The OCS class backend doesn't have the /api/shoreline routes (signup, survey),
// so there the page uses OCS signup and keeps the survey answer on the device.
export const usesOcsBackend = apiURI === 'https://flask.opencodingsociety.com';

async function readJson(response) {
    const raw = await response.text();
    try { return raw ? JSON.parse(raw) : {}; } catch (_) { return { message: raw }; }
}

// One /api/id request per page load: the header and the login page both ask for the
// user, so share a single in-flight promise instead of hitting the backend twice.
let currentUserPromise = null;

function rememberUser(user) {
    currentUserPromise = Promise.resolve(user);
    return user;
}

// How long to wait for the backend to say who is signed in. A backend that is down can
// leave the request hanging for minutes, which used to freeze language changes and the
// Preferences page; after this the page carries on as signed out.
const USER_CHECK_MS = 8000;

/** Current user from /api/id, or null when there is no valid session (or no answer in time). */
export function getShorelineUser() {
    if (!currentUserPromise) {
        const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(USER_CHECK_MS) : undefined;
        currentUserPromise = fetch(`${apiURI}/api/id`, { ...fetchOptions, signal })
            .then(res => (res.ok ? res.json() : null))
            .catch(err => {
                console.warn('Shoreline: could not reach backend for /api/id', err);
                return null;
            });
    }
    return currentUserPromise;
}

/** POST /api/authenticate. Resolves to the user on success, throws with a readable message otherwise. */
export async function shorelineLogin(uid, password) {
    const res = await fetch(`${apiURI}/api/authenticate`, {
        ...fetchOptions,
        method: 'POST',
        cache: 'no-cache',
        body: JSON.stringify({ uid, password }),
    });
    if (!res.ok) {
        const data = await readJson(res);
        throw new Error(data.message || (res.status === 401 ? 'Wrong username or password.' : `Login failed (${res.status})`));
    }
    // /api/authenticate already returns the user, so skip a second /api/id round trip.
    const data = await readJson(res);
    return rememberUser(data.user || { uid, name: uid });
}

/**
 * POST /api/shoreline/signup then log in. Shoreline has its own signup route because the
 * OCS /api/user route only accepts real GitHub usernames and leaves accounts inactive
 * until a teacher approves them (see docs/shoreline-backend/shoreline.py).
 */
export async function shorelineSignup({ name, uid, email, password }) {
    const res = await fetch(`${apiURI}/api/shoreline/signup`, {
        ...fetchOptions,
        method: 'POST',
        body: JSON.stringify({ name, uid, email, password }),
    });
    const data = await readJson(res);
    if (!res.ok) {
        throw new Error(res.status === 404
            ? 'Signup route missing on the Flask server: add api/shoreline.py (see docs/shoreline-backend).'
            : (data.message || `Sign up failed (${res.status})`));
    }
    return shorelineLogin(uid, password);
}

/** DELETE /api/authenticate clears the JWT cookie. */
export async function shorelineLogout() {
    try {
        await fetch(`${apiURI}/api/authenticate`, { ...fetchOptions, method: 'DELETE' });
    } catch (err) {
        console.warn('Shoreline: logout request failed', err);
    }
    localStorage.removeItem(SURVEY_KEY);
    // Back to the default look and English, so the next person on this device starts fresh.
    resetPreferences();
    rememberUser(null);
}

/**
 * Save the donate / volunteer / none choice.
 * Goes to Flask (POST /api/shoreline/survey, authenticated by the JWT cookie) and is
 * mirrored in localStorage so the UI still knows the answer if the request fails.
 */
export async function saveSurveyChoice(choice) {
    localStorage.setItem(SURVEY_KEY, JSON.stringify({ choice, at: Date.now() }));
    const res = await fetch(`${apiURI}/api/shoreline/survey`, {
        ...fetchOptions,
        method: 'POST',
        body: JSON.stringify({ choice }),
    });
    if (!res.ok) {
        const data = await readJson(res);
        throw new Error(data.message || `Survey save failed (${res.status})`);
    }
    return readJson(res);
}

export function getSavedSurveyChoice() {
    try { return JSON.parse(localStorage.getItem(SURVEY_KEY) || 'null'); } catch (_) { return null; }
}

/**
 * Run a backend call, and if it takes longer than `afterMs` call `onSlow()` once.
 * Render's free plan sleeps when idle and takes up to a minute to wake, so tell the
 * user why they're waiting instead of leaving a frozen button.
 */
export async function withSlowNotice(promise, onSlow, afterMs = 3000) {
    const timer = setTimeout(onSlow, afterMs);
    try {
        return await promise;
    } finally {
        clearTimeout(timer);
    }
}

function initials(name = '') {
    return name.trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
}

/**
 * Render the header auth slot: Login button when signed out, avatar + dropdown when signed in.
 * `el` is the container (e.g. #shorelineAuthArea). Returns the user or null.
 */
export async function renderShorelineAuth(el) {
    if (!el) return null;
    const user = await getShorelineUser();

    if (!user) {
        el.innerHTML = `<a class="ocs__btn medium accent" href="${baseurl}/shoreline-login">Login</a>`;
        return null;
    }

    // OCS avatar element (initials in an <abbr>, see _sass/open-coding/elements/avatars),
    // or the profile picture when the user has one.
    const name = user.name || user.uid;
    const avatar = user.pfp
        ? `<img class="sl-avatar__img" src="${user.pfp.startsWith('data:') || user.pfp.startsWith('http') ? user.pfp : `${apiURI}/${user.pfp}`}" alt="">`
        : `<abbr class="ocs__avatar" title="${name}">${initials(user.name)}</abbr>`;

    // Profile and Preferences for everyone; Analytics too for admins (account-model.js).
    const tabLinks = accountTabs(user)
        .map(tab => `<a class="ocs__btn small accent" href="${baseurl}${tab.path}">${tab.label}</a>`)
        .join('');
    const adminBadge = isShorelineAdmin(user) ? '<small class="sl-avatar__role">Admin</small>' : '';

    el.innerHTML = `
        <div class="sl-avatar">
            <button type="button" class="sl-avatar__btn" aria-haspopup="true" aria-expanded="false" aria-label="Account menu for ${name}">
                ${avatar}
            </button>
            <div class="sl-avatar__menu ocs__links" hidden>
                <strong class="sl-avatar__name">${name}</strong>
                ${adminBadge}
                ${tabLinks}
                <button type="button" class="ocs__btn small alert-red sl-avatar__logout">Log out</button>
            </div>
        </div>`;

    const btn = el.querySelector('.sl-avatar__btn');
    const menu = el.querySelector('.sl-avatar__menu');
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.hidden = !menu.hidden;
        btn.setAttribute('aria-expanded', String(!menu.hidden));
    });
    document.addEventListener('click', (e) => {
        if (!el.contains(e.target)) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    });
    el.querySelector('.sl-avatar__logout').addEventListener('click', async () => {
        await shorelineLogout();
        window.location.href = `${baseurl}/shoreline/`;
    });

    return user;
}
