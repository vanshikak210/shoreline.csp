---
---
// Volunteer pages (_includes/shoreline/sections/):
//   mountSignup     Become a Volunteer: pick one role (saved at once); step 2 is Shoreline's form
//   mountShiftBoard Volunteer Hub: monthly shift calendar (3 per shift, 10 minute hold) next to the hotspot map
//   mountMyHours    Volunteer Hub: your total hours + quick "add hours" form
//   mountNewsFeed   Volunteer Hub: links from Shoreline's public news page (the backend's scraper)
// Each one only runs if its section is on the page.

import { getShorelineUser, apiURI } from '{{ site.baseurl }}/assets/js/shoreline/auth.js';
import { pickStore, formatHours } from '{{ site.baseurl }}/assets/js/shoreline/profile.js';
import { clockLabel } from '{{ site.baseurl }}/assets/js/shoreline/home-hub.js';
import {
    SLOTS, monthGrid, shiftMonth, startHold, holdActive, countdownLabel, slotState,
} from '{{ site.baseurl }}/assets/js/shoreline/shift-model.js';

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
// Rules (3 volunteers per shift, 10 minute hold, month layout) are in shift-model.js.
// This part only reads and writes the page and this device's storage.

const HOLD_KEY = 'shoreline.shiftHold';
const BOOKINGS_KEY = 'shoreline.shiftBookings';

/** Small wrapper so a blocked or full localStorage never breaks the calendar. */
function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; }
}
function writeJson(key, value) {
    try {
        if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value));
    } catch (_) { /* the calendar still works for this visit */ }
}

const monthTitle = ({ year, month }) => new Date(Date.UTC(year, month - 1, 1))
    .toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const dayName = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
const WEEKDAY_HEADS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const SLOT_SHORT = { morning: 'AM', afternoon: 'PM' };

function slotButton({ iso, slot, shift, info }) {
    const { state, spotsLeft, capacity } = info;
    const what = `${dayName(iso)}, ${shift.name}, ${clockLabel(shift.start)} to ${clockLabel(shift.end)}`;
    const text = { open: `${SLOT_SHORT[slot]} ${spotsLeft} open`, held: `${SLOT_SHORT[slot]} held`,
        mine: `${SLOT_SHORT[slot]} yours`, full: `${SLOT_SHORT[slot]} full`, past: SLOT_SHORT[slot] }[state];
    const aria = { open: `${what}: ${spotsLeft} of ${capacity} spots open, hold a spot`, held: `${what}: held for you`,
        mine: `${what}: you are booked`, full: `${what}: full`, past: `${what}: already over` }[state];
    const disabled = state === 'full' || state === 'past' || state === 'mine' ? ' disabled' : '';
    return `<button type="button" class="ocs__btn small sl-slot sl-slot--${state}" data-iso="${iso}" data-slot="${slot}" aria-label="${aria}"${disabled}>${text}</button>`;
}

async function mountShiftBoard() {
    const grid = $('shiftGrid');
    if (!grid) return;
    const times = JSON.parse($('shiftTimes').textContent);
    const capacity = Number(grid.dataset.capacity);
    const holdMinutes = Number(grid.dataset.holdMinutes);
    const user = await getShorelineUser();
    const note = $('shiftNote');
    const holdBar = $('shiftHold');
    const who = user ? `.${user.uid || 'account'}` : '';

    const today = todayPacific();
    const [thisYear, thisMonth] = today.split('-').map(Number);
    let shown = { year: thisYear, month: thisMonth };
    let hold = user ? readJson(HOLD_KEY + who, null) : null;
    let bookings = user ? readJson(BOOKINGS_KEY + who, []) : [];

    const saveHold = next => { hold = next; writeJson(HOLD_KEY + who, next); };

    function releaseIfExpired() {
        if (hold && !holdActive(hold, Date.now())) {
            saveHold(null);
            note.textContent = 'Your 10 minute hold ran out and the spot was released. Pick the shift again to hold it.';
        }
    }

    function drawHoldBar() {
        const active = holdActive(hold, Date.now());
        holdBar.hidden = !active;
        if (!active) return;
        const shift = times.shifts.find(s => s.name.toLowerCase().startsWith(hold.slot));
        $('shiftHoldText').textContent =
            `Holding ${shift.name.toLowerCase()} on ${dayName(hold.iso)} (${clockLabel(shift.start)} to ${clockLabel(shift.end)}). ` +
            `Confirm within ${countdownLabel(hold, Date.now())} or the spot is released.`;
    }

    function draw() {
        releaseIfExpired();
        const now = Date.now();
        $('shiftMonth').textContent = monthTitle(shown);
        $('shiftPrev').disabled = shown.year === thisYear && shown.month === thisMonth;
        const cells = WEEKDAY_HEADS.map(name => `<div class="sl-monthgrid__head" role="columnheader">${name}</div>`);
        for (const week of monthGrid(shown.year, shown.month)) {
            for (const iso of week) {
                if (!iso) { cells.push('<div class="sl-day sl-day--empty" role="gridcell"></div>'); continue; }
                const slots = SLOTS.map((slot, i) => slotButton({
                    iso, slot, shift: times.shifts[i],
                    info: slotState({ iso, slot, today, hold, bookings, now, capacity }),
                })).join('');
                cells.push(`<div class="sl-day${iso < today ? ' sl-day--past' : ''}" role="gridcell"><span class="sl-day__num">${Number(iso.slice(8))}</span>${slots}</div>`);
            }
        }
        grid.innerHTML = cells.join('');
        drawHoldBar();
    }

    grid.addEventListener('click', event => {
        const button = event.target.closest('button[data-slot]');
        if (!button || button.disabled) return;
        if (!user) { window.location.href = grid.dataset.loginUrl; return; }
        // One hold at a time: picking another shift moves the hold there.
        saveHold(startHold(button.dataset.iso, button.dataset.slot, Date.now(), holdMinutes));
        note.textContent = `Spot held for ${holdMinutes} minutes. Confirm it below to book the shift.`;
        draw();
    });

    $('shiftConfirm').addEventListener('click', () => {
        if (!holdActive(hold, Date.now())) { draw(); return; }
        // TODO(shift API): POST /api/shoreline/shifts { iso, slot } and use the server's answer.
        bookings = [...bookings, { iso: hold.iso, slot: hold.slot }];
        writeJson(BOOKINGS_KEY + who, bookings);
        saveHold(null);
        note.textContent = 'Shift booked on this device. It will be shared with Shoreline once shift sign-up is live.';
        draw();
    });

    $('shiftCancel').addEventListener('click', () => {
        saveHold(null);
        note.textContent = 'Spot released.';
        draw();
    });

    const step = delta => {
        const next = shiftMonth(shown, delta);
        if (next.year * 12 + next.month < thisYear * 12 + thisMonth) return;
        shown = next;
        draw();
    };
    $('shiftPrev').addEventListener('click', () => step(-1));
    $('shiftNext').addEventListener('click', () => step(1));

    // Once a second: tick the countdown, and redraw when a hold runs out.
    setInterval(() => {
        if (!hold) return;
        if (holdActive(hold, Date.now())) drawHoldBar(); else draw();
    }, 1000);

    draw();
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
