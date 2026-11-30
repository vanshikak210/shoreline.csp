---
---
// Homepage hub (_includes/shoreline/home.html): the "What brings you here?" tabs, the live
// Compass Station status, and the account card (welcome back + quick actions when signed in).

import { apiURI, getShorelineUser } from '{{ site.baseurl }}/assets/js/shoreline/auth.js';
import { isShorelineAdmin } from '{{ site.baseurl }}/assets/js/shoreline/account-model.js';

const ZONE = 'America/Los_Angeles';
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ---- Compass Station status (pure: hours + a moment in time -> words) ----

/** The weekday (0 = Sunday) and minutes since midnight in Pacific time. */
export function pacificClock(date) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
        timeZone: ZONE, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
    }).formatToParts(date).map(p => [p.type, p.value]));
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
    return { day, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

const toMinutes = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** "10:00" -> "10 AM", "13:30" -> "1:30 PM". */
export function clockLabel(hhmm) {
    const mins = toMinutes(hhmm);
    const h = Math.floor(mins / 60), m = mins % 60;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return m ? `${h12}:${String(m).padStart(2, '0')} ${suffix}` : `${h12} ${suffix}`;
}

/**
 * Whether The Compass Station is open, and what to tell people.
 * Returns { open, headline, detail }.
 */
export function stationStatus(hours, date = new Date()) {
    const { day, minutes } = pacificClock(date);
    const today = hours.find(h => h.day === day);
    if (today && minutes >= toMinutes(today.open) && minutes < toMinutes(today.close)) {
        const left = toMinutes(today.close) - minutes;
        return {
            open: true,
            headline: left <= 30 ? `Open now, closes in ${left} min` : `Open now until ${clockLabel(today.close)}`,
            detail: today.note ? `Walk in any time before ${clockLabel(today.close)} (${today.note}).` : `Walk in any time before ${clockLabel(today.close)}.`,
        };
    }
    // Next opening: later today, or the next day with hours (up to a week ahead).
    for (let ahead = 0; ahead <= 7; ahead++) {
        const d = (day + ahead) % 7;
        const slot = hours.find(h => h.day === d);
        if (!slot || (ahead === 0 && minutes >= toMinutes(slot.open))) continue;
        const when = ahead === 0 ? 'today' : ahead === 1 ? 'tomorrow' : DAY_NAMES[d];
        return {
            open: false,
            headline: `Closed now, opens ${when} at ${clockLabel(slot.open)}`,
            detail: 'The help line can still point you to food, shelter and services.',
        };
    }
    return { open: false, headline: 'Closed now', detail: 'Call the help line for what is open.' };
}

// ---- Tabs (OCS ocs__tabs: the active tab carries active/text-blue-500/border-blue-500) ----

function mountTabs() {
    const tabs = [...document.querySelectorAll('.sl-hub [role="tab"]')];
    if (!tabs.length) return;
    const select = (tab, { focus = false, updateHash = true } = {}) => {
        tabs.forEach(t => {
            const on = t === tab;
            t.classList.toggle('active', on);
            t.classList.toggle('text-blue-500', on);
            t.classList.toggle('border-blue-500', on);
            t.setAttribute('aria-selected', String(on));
            t.tabIndex = on ? 0 : -1;
            document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
        });
        // On a phone the tab row scrolls sideways: keep the chosen tab in view.
        const list = tab.closest('.ocs__tabs-list');
        if (list) list.scrollLeft = Math.max(0, tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2);
        if (focus) tab.focus();
        if (updateHash) history.replaceState(null, '', `#${tab.dataset.path}`);
    };
    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => select(tab));
        tab.addEventListener('keydown', event => {
            const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
            if (event.key in keys) {
                event.preventDefault();
                select(tabs[(i + keys[event.key] + tabs.length) % tabs.length], { focus: true });
            } else if (event.key === 'Home' || event.key === 'End') {
                event.preventDefault();
                select(tabs[event.key === 'Home' ? 0 : tabs.length - 1], { focus: true });
            }
        });
    });
    // /#volunteer (or #help, #give, #learn) opens that path, so other pages can link straight to it.
    const fromHash = () => {
        const wanted = tabs.find(t => `#${t.dataset.path}` === location.hash);
        if (wanted) {
            select(wanted, { updateHash: false });
            document.getElementById('start').scrollIntoView();
        }
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
}

// ---- Live status and account card ----

function mountStatus() {
    const pill = document.getElementById('stationStatus');
    const hoursEl = document.getElementById('compassHours');
    if (!pill || !hoursEl) return;
    const hours = JSON.parse(hoursEl.textContent);
    const render = () => {
        const status = stationStatus(hours);
        pill.textContent = status.headline;
        pill.dataset.state = status.open ? 'open' : 'closed';
        document.getElementById('stationDetail').textContent = status.detail;
    };
    render();
    setInterval(render, 60000);
}

function el(tag, attrs = {}, text = '') {
    const node = Object.assign(document.createElement(tag), attrs);
    if (text) node.textContent = text;
    return node;
}

async function mountAccount({ profileUrl, preferencesUrl, analyticsUrl }) {
    const card = document.getElementById('hubAccount');
    if (!card) return;
    const user = await getShorelineUser();
    if (!user) return;  // signed out: keep the sign-in card from the HTML

    const first = String(user.name || user.uid || '').trim().split(/\s+/)[0] || 'friend';
    const actions = el('div', { className: 'ocs__links' });
    actions.append(
        el('a', { className: 'ocs__btn medium accent fill', href: `${profileUrl}#hoursForm` }, 'Log hours'),
        el('a', { className: 'ocs__btn medium accent', href: profileUrl }, 'My profile'),
        el('a', { className: 'ocs__btn medium accent', href: preferencesUrl }, 'Preferences'),
    );
    if (isShorelineAdmin(user)) actions.append(el('a', { className: 'ocs__btn medium accent', href: analyticsUrl }, 'Analytics'));
    const summary = el('p', {}, 'Pick up where you left off.');
    card.replaceChildren(el('h2', {}, `Welcome back, ${first}`), summary, actions);

    // Their volunteer total, when the backend has it (plain GET: no CORS preflight).
    try {
        const res = await fetch(`${apiURI}/api/shoreline/profile`, { mode: 'cors', credentials: 'include', cache: 'no-store' });
        if (!res.ok) return;
        const profile = await res.json();
        const hours = Number(profile.total_hours) || 0;
        summary.textContent = hours
            ? `You've given ${hours % 1 ? hours.toFixed(1) : hours} hour${hours === 1 ? '' : 's'} across ${profile.shifts} shift${profile.shifts === 1 ? '' : 's'}. Thank you.`
            : 'No hours logged yet. Add your first shift on your profile.';
    } catch (_) { /* keep the generic line */ }
}

export function mountHomeHub(urls) {
    mountTabs();
    mountStatus();
    mountAccount(urls);
}
