---
---
// Homepage hub (_includes/shoreline/home.html): the live Compass Station status pill
// and the sign-in / avatar corner. The doors are plain links.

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
            headline: `Closed now · opens ${when} at ${clockLabel(slot.open)}`,
            detail: 'The help line can still point you to food, shelter and services.',
        };
    }
    return { open: false, headline: 'Closed now', detail: 'Call the help line for what is open.' };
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
    mountStatus();
    // Same corner as every other Shoreline page: Login button, or the avatar with its menu.
    renderShorelineAuth(document.getElementById('hubAccount'));
}
