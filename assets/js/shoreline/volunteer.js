---
---
// Volunteer pages (_includes/shoreline/sections/):
//   mountSignup     Become a Volunteer: one role + one interest form, saved together
//   mountShiftBoard Volunteer Hub: this week's shifts (Open / Occupied) next to the hotspot map
//   mountMyHours    Volunteer Hub: your total hours + quick "add hours" form
// Each one only runs if its section is on the page.

import { getShorelineUser } from '{{ site.baseurl }}/assets/js/shoreline/auth.js';
import { pickStore, formatHours } from '{{ site.baseurl }}/assets/js/shoreline/profile.js';
import { pacificClock, clockLabel } from '{{ site.baseurl }}/assets/js/shoreline/home-hub.js';

const $ = id => document.getElementById(id);
const escapeHtml = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const INTEREST_KEY = 'shoreline.volunteerInterest';

function todayPacific() {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
}

// ---- Become a Volunteer ----

async function mountSignup() {
    const form = $('volunteerSignup');
    if (!form) return;
    const status = $('signupStatus');
    const user = await getShorelineUser();
    if (user) {
        if (user.name && !form.elements.name.value) form.elements.name.value = user.name;
        if (user.email && user.email !== '?' && !form.elements.email.value) form.elements.email.value = user.email;
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        const role = form.querySelector('input[name="role"]:checked');
        if (!role) {
            status.textContent = 'Pick a role in step 1 first.';
            form.querySelector('input[name="role"]').focus();
            return;
        }
        if (!form.reportValidity()) return;

        const el = form.elements;
        const answers = {
            role: role.value,
            roleTitle: role.dataset.title,
            name: el.name.value.trim(),
            email: el.email.value.trim(),
            phone: el.phone.value.trim(),
            availability: [...form.querySelectorAll('input[name="availability"]:checked')].map(b => b.value),
            bio: el.bio.value.trim(),
        };

        const button = form.querySelector('button[type=submit]');
        button.disabled = true;
        status.textContent = 'Saving...';
        try {
            if (user) {
                // Saved with the account: the role goes in interests, the answers in the profile.
                const { store } = await pickStore(user);
                await store.save({
                    name: answers.name,
                    email: answers.email,
                    phone: answers.phone,
                    availability: answers.availability.join(', '),
                    bio: answers.bio,
                    interests: [answers.roleTitle],
                    choice: 'volunteer',
                });
            } else {
                // TODO(backend): POST /api/shoreline/volunteer-interest for visitors without an
                // account. Until that route exists, keep the form on this device only.
                localStorage.setItem(INTEREST_KEY, JSON.stringify({ ...answers, saved: new Date().toISOString() }));
            }
        } catch (err) {
            status.textContent = `Couldn't save your form: ${err.message}`;
            button.disabled = false;
            return;
        }

        status.textContent = '';
        form.hidden = true;
        const done = $('signupDone');
        $('signupDoneTitle').textContent = `Thanks, ${answers.name.split(' ')[0]}!`;
        $('signupDoneText').textContent = user
            ? `You signed up as a ${answers.roleTitle}. Your answers are saved to your account.`
            : `You picked ${answers.roleTitle}. Your answers are saved on this device. Create an account so Shoreline can see them.`;
        done.hidden = false;
        done.focus();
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

export function mountVolunteerPage() {
    mountSignup();
    mountShiftBoard();
    mountMyHours();
}
