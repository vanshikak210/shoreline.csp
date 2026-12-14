---
---
// Volunteer pages (_includes/shoreline/sections/):
//   mountSignup     Become a Volunteer: pick one role (saved at once); step 2 is Shoreline's form
//   mountShiftBoard Volunteer Hub: this week's shifts (Open / Occupied) next to the hotspot map
//   mountMyHours    Volunteer Hub: your total hours + quick "add hours" form
//   mountNewsFeed   Volunteer Hub: links from Shoreline's public news page (the backend's scraper)
// Each one only runs if its section is on the page.

import { getShorelineUser, apiURI } from '{{ site.baseurl }}/assets/js/shoreline/auth.js';
import { pickStore, formatHours } from '{{ site.baseurl }}/assets/js/shoreline/profile.js';
import { pacificClock, clockLabel } from '{{ site.baseurl }}/assets/js/shoreline/home-hub.js';

const $ = id => document.getElementById(id);
const escapeHtml = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ROLE_KEY = 'shoreline.volunteerRole';

function todayPacific() {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
}

// ---- Become a Volunteer ----
// Step 1 saves the chosen role the moment it is picked. Step 2 is Shoreline's own form.

const ROLE_TITLES = [...document.querySelectorAll('#volunteerSignup input[name="role"]')].map(r => r.dataset.title);

async function mountSignup() {
    const form = $('volunteerSignup');
    if (!form) return;
    const status = $('signupStatus');
    const user = await getShorelineUser();

    // Show the role saved earlier (account first, then this device).
    let store = null;
    try {
        if (user) {
            ({ store } = await pickStore(user));
            const profile = await store.load();
            const saved = (profile.interests || []).find(title => ROLE_TITLES.includes(title));
            if (saved) select(saved);
        } else {
            const saved = localStorage.getItem(ROLE_KEY);
            if (saved) select(saved);
        }
    } catch (_) { /* the role just starts empty */ }

    function select(title) {
        const radio = [...form.querySelectorAll('input[name="role"]')].find(r => r.dataset.title === title);
        if (radio) radio.checked = true;
    }

    form.addEventListener('change', async event => {
        const radio = event.target.closest('input[name="role"]');
        if (!radio) return;
        const title = radio.dataset.title;
        if (!user) {
            // TODO(backend): save for visitors without an account. Until then, keep it on this device.
            localStorage.setItem(ROLE_KEY, title);
            status.innerHTML = `Picked ${escapeHtml(title)}. <a href="${form.dataset.loginUrl}">Log in</a> to save your role to your account.`;
            return;
        }
        status.textContent = 'Saving...';
        try {
            // One role per person: replace any earlier role, keep the other interests.
            const profile = await store.load();
            const others = (profile.interests || []).filter(i => !ROLE_TITLES.includes(i));
            await store.save({ interests: [...others, title], choice: 'volunteer' });
            status.textContent = `Saved: ${title}.`;
        } catch (err) {
            status.textContent = `Couldn't save your role: ${err.message}`;
        }
    });
}

// ---- Volunteer Hub: shift calendar ----

/** Monday of the week to show (next week on Saturday and Sunday), as a Date. */
function weekStart(now = new Date()) {
    const { day } = pacificClock(now);
    const offset = day === 0 ? 1 : day === 6 ? 2 : 1 - day;
    return new Date(now.getTime() + offset * 86400000);
}

const dayLabel = date => date.toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric' });

async function mountShiftBoard() {
    const grid = $('shiftGrid');
    if (!grid) return;
    const times = JSON.parse($('shiftTimes').textContent);
    // TODO(shift API): replace with GET /api/shoreline/shifts?week=YYYY-MM-DD →
    // [{ key: "2-morning", volunteer: "Name" }]. Names show only to signed-in users.
    const taken = new Map(JSON.parse(grid.dataset.sampleTaken || '[]').map(key => [key, null]));
    const user = await getShorelineUser();
    const note = $('shiftNote');

    const monday = weekStart();
    $('shiftWeek').textContent = `Week of ${dayLabel(monday)}`;
    const days = times.days.map((d, i) => ({ d, date: new Date(monday.getTime() + i * 86400000) }));

    grid.style.setProperty('--days', days.length);
    const cells = [`<div class="sl-shiftgrid__corner"></div>`];
    days.forEach(({ date }) => cells.push(`<div class="sl-shiftgrid__day" role="columnheader">${dayLabel(date)}</div>`));
    times.shifts.forEach(shift => {
        const slot = shift.name.split(' ')[0].toLowerCase();
        cells.push(`<div class="sl-shiftgrid__shift" role="rowheader"><strong>${shift.name}</strong><span>${clockLabel(shift.start)} to ${clockLabel(shift.end)}</span></div>`);
        days.forEach(({ d, date }) => {
            const key = `${d}-${slot}`;
            const label = `${dayLabel(date)}, ${shift.name}`;
            if (taken.has(key)) {
                const name = user && taken.get(key);
                cells.push(`<div class="sl-slot sl-slot--taken" role="gridcell" aria-label="${label}: occupied">Occupied${name ? `<span>${escapeHtml(name)}</span>` : ''}</div>`);
            } else {
                cells.push(`<div class="sl-slot sl-slot--open" role="gridcell"><button type="button" class="ocs__btn small accent" data-slot="${key}" aria-label="${label}: open, sign up">Open</button></div>`);
            }
        });
    });
    grid.innerHTML = cells.join('');

    grid.addEventListener('click', event => {
        const button = event.target.closest('button[data-slot]');
        if (!button) return;
        if (!user) {
            window.location.href = grid.dataset.loginUrl;
            return;
        }
        // TODO(shift API): POST /api/shoreline/shifts { key, week } to claim the slot.
        note.textContent = 'Shift sign-up isn\'t live yet. Sign up as a volunteer and the coordinator will schedule you.';
    });
}

// ---- Volunteer Hub: your shifts and hours ----

async function mountMyHours() {
    if (!$('myHours')) return;
    const user = await getShorelineUser();
    if (!user) return;
    let store;
    try {
        ({ store } = await pickStore(user));
    } catch (err) {
        $('myHoursStatus').textContent = `Couldn't load your hours: ${err.message}`;
        $('myHoursOut').hidden = true;
        $('myHoursIn').hidden = false;
        return;
    }
    const show = profile => {
        $('myHoursTotal').textContent = formatHours(profile.total_hours || 0);
        $('myHoursShifts').textContent = String(profile.shifts || 0);
    };
    show(await store.load());
    $('myHoursOut').hidden = true;
    $('myHoursIn').hidden = false;
    const date = $('mhDate');
    date.value = todayPacific();
    date.max = todayPacific();

    $('myHoursForm').addEventListener('submit', async event => {
        event.preventDefault();
        const el = event.target.elements;
        const status = $('myHoursStatus');
        status.textContent = 'Saving...';
        try {
            await store.addHours({ date: el.date.value, activity: el.activity.value, hours: Number(el.hours.value), notes: '' });
            show(await store.load());
            status.textContent = 'Added.';
        } catch (err) {
            status.textContent = `Couldn't add hours: ${err.message}`;
        }
    });
}

// ---- Shoreline in the news ----
// The backend scrapes Shoreline's public news page (ethical scraper, no duplicates) and serves the
// saved links at GET /api/resources. Only http(s) links are shown, and every title is escaped.

const isHttpUrl = url => /^https?:\/\//i.test(url);

async function mountNewsFeed() {
    const list = $('newsFeed');
    if (!list) return;
    const note = text => { list.innerHTML = `<li class="ocs__card sl-news__item"><p>${escapeHtml(text)}</p></li>`; };
    try {
        const res = await fetch(`${apiURI}/api/resources`);
        if (!res.ok) throw new Error(`status ${res.status}`);
        const { items = [] } = await res.json();
        const links = items.filter(item => item.title && isHttpUrl(item.url)).slice(-8).reverse();
        if (!links.length) return note('No news saved yet. Check back soon.');
        list.innerHTML = links.map(item => `<li class="ocs__card sl-news__item">
            <h3><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" style="color:inherit">${escapeHtml(item.title)}</a></h3>
        </li>`).join('');
    } catch (err) {
        note('Shoreline news is unavailable right now. Try again later.');
    }
}

export function mountVolunteerPage() {
    mountSignup();
    mountShiftBoard();
    mountMyHours();
    mountNewsFeed();
}
