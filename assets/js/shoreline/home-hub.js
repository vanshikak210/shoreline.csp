---
---
// Homepage hub (_includes/shoreline/home.html): the "What do you need today?" search,
// the live Compass Station status pill, and the sign-in / avatar corner.

import { renderShorelineAuth } from '{{ site.baseurl }}/assets/js/shoreline/auth.js';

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
            headline: left <= 30 ? `Compass Station: open, closes in ${left} min` : `Compass Station: open until ${clockLabel(today.close)}`,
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
            headline: `Compass Station: closed, opens ${when} ${clockLabel(slot.open)}`,
            detail: 'The help line can still point you to food, shelter and services.',
        };
    }
    return { open: false, headline: 'Compass Station: closed', detail: 'Call the help line for what is open.' };
}

// ---- Search (pure: list + words typed -> best matches) ----

const normalize = text => String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s-]/g, ' ');

/**
 * The items that match what was typed, best first (at most `limit`).
 * Every word typed must match the title, text or extra words; a title match counts most.
 */
export function rankMatches(items, query, limit = 6) {
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const scored = [];
    items.forEach((item, order) => {
        const title = normalize(item.title);
        const words = normalize(`${item.words} ${item.text}`).split(/\s+/);
        const titleWords = title.split(/\s+/);
        let score = 0;
        for (const term of terms) {
            if (titleWords.some(w => w.startsWith(term))) score += 3;
            else if (words.some(w => w.startsWith(term))) score += 2;
            else if (title.includes(term) || words.some(w => w.includes(term))) score += 1;
            else return;  // every word typed has to match somewhere
        }
        scored.push({ item, score, order });
    });
    return scored.sort((a, b) => b.score - a.score || a.order - b.order).slice(0, limit).map(s => s.item);
}

function mountSearch() {
    const form = document.getElementById('hubSearch');
    const input = document.getElementById('hubQuery');
    const box = document.getElementById('hubResults');
    const dataEl = document.getElementById('hubSearchData');
    if (!form || !input || !box || !dataEl) return;
    const items = JSON.parse(dataEl.textContent);
    let matches = [];
    let active = -1;

    const open = isOpen => {
        box.hidden = !isOpen;
        input.setAttribute('aria-expanded', String(isOpen));
    };
    const highlight = index => {
        active = index;
        [...box.children].forEach((row, i) => row.setAttribute('aria-selected', String(i === index)));
        if (index >= 0) input.setAttribute('aria-activedescendant', `hubResult-${index}`);
        else input.removeAttribute('aria-activedescendant');
    };
    const render = () => {
        matches = rankMatches(items, input.value);
        box.replaceChildren();
        if (!input.value.trim()) { open(false); return; }
        if (!matches.length) {
            const none = document.createElement('p');
            none.className = 'sl-finder__none';
            none.textContent = 'Nothing matched. Try "shower", "food" or "volunteer", or call the help line: (858) 247-7088.';
            box.append(none);
        }
        matches.forEach((item, i) => {
            // Each match is an OCS nav card; text goes in with textContent (never HTML).
            const row = document.createElement('a');
            row.className = 'ocs__nav-card';
            row.id = `hubResult-${i}`;
            row.href = item.url;
            row.setAttribute('role', 'option');
            row.tabIndex = -1;
            const title = document.createElement('span');
            title.className = 'ocs__nav-card-title';
            title.textContent = item.title;
            const text = document.createElement('span');
            text.className = 'ocs__text';
            text.textContent = item.text;
            row.append(title, text);
            row.addEventListener('mouseenter', () => highlight(i));
            box.append(row);
        });
        open(true);
        highlight(matches.length ? 0 : -1);
    };

    input.addEventListener('input', render);
    input.addEventListener('focus', () => { if (input.value.trim()) render(); });
    input.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            if (!matches.length) return;
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            highlight((active + step + matches.length) % matches.length);
        } else if (event.key === 'Escape') {
            input.value = '';
            render();
        }
    });
    // Enter goes to the highlighted match (the best one unless the arrows moved).
    form.addEventListener('submit', event => {
        event.preventDefault();
        const choice = matches[active] || matches[0];
        if (choice) window.location.href = choice.url;
    });
    document.addEventListener('click', event => { if (!form.contains(event.target)) open(false); });
}

// ---- Live status and account corner ----

function mountStatus() {
    const pill = document.getElementById('stationStatus');
    const hoursEl = document.getElementById('compassHours');
    if (!pill || !hoursEl) return;
    const hours = JSON.parse(hoursEl.textContent);
    const render = () => {
        const status = stationStatus(hours);
        pill.textContent = status.headline;
        pill.dataset.state = status.open ? 'open' : 'closed';
        pill.title = `${status.detail} 1004 Chalcedony St.`;
    };
    render();
    setInterval(render, 60000);
}

export function mountHomeHub() {
    mountSearch();
    mountStatus();
    // Same corner as every other Shoreline page: Login button, or the avatar with its menu.
    renderShorelineAuth(document.getElementById('hubAccount'));
}
