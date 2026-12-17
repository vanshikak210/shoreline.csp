// Volunteer shift calendar rules (pure functions, no page or storage access).
// Run the tests: node --test tests/shoreline_shift_model.test.mjs
//
// Shoreline's rules: Monday to Friday, two shifts a day, up to SHIFT_CAPACITY volunteers per
// shift. Clicking a slot holds one spot for HOLD_MINUTES so the volunteer can confirm it.
// Dates are ISO strings ("2026-12-22") so no time zone can move a shift to another day.

export const SHIFT_CAPACITY = 3;
export const HOLD_MINUTES = 10;
export const SLOTS = ['morning', 'afternoon'];

const pad = n => String(n).padStart(2, '0');
export const isoDate = (year, month, day) => `${year}-${pad(month)}-${pad(day)}`;

/** Day of week (0 = Sunday) for an ISO date. */
function weekday(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * The weekdays of one month as rows of five (Mon to Fri). Days outside the month are null.
 * month is 1 to 12.
 */
export function monthGrid(year, month) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        throw new RangeError(`monthGrid needs a year and a month from 1 to 12, got ${year}/${month}`);
    }
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const weeks = [];
    let week = [null, null, null, null, null];
    for (let day = 1; day <= lastDay; day++) {
        const iso = isoDate(year, month, day);
        const dow = weekday(iso);
        if (dow === 0 || dow === 6) continue;
        week[dow - 1] = iso;
        if (dow === 5) { weeks.push(week); week = [null, null, null, null, null]; }
    }
    if (week.some(Boolean)) weeks.push(week);
    return weeks;
}

/** The month before or after (delta = -1 or 1), as { year, month }. */
export function shiftMonth({ year, month }, delta) {
    const index = year * 12 + (month - 1) + delta;
    return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/**
 * Sample volunteers already signed up, until the shifts backend exists. The same date and
 * slot always give the same number (0 to capacity), so the calendar does not change on reload.
 */
export function sampleFilled(iso, slot, capacity = SHIFT_CAPACITY) {
    let hash = 0;
    for (const char of `${iso}-${slot}`) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return hash % (capacity + 1);
}

/** A hold is { iso, slot, expiresAt } with expiresAt in milliseconds. */
export function startHold(iso, slot, now, minutes = HOLD_MINUTES) {
    if (!SLOTS.includes(slot)) throw new RangeError(`Unknown shift slot: ${slot}`);
    return { iso, slot, expiresAt: now + minutes * 60000 };
}

export const holdActive = (hold, now) => Boolean(hold) && hold.expiresAt > now;

/** "9:41" style countdown, never negative. */
export function countdownLabel(hold, now) {
    const seconds = Math.max(0, Math.ceil((hold.expiresAt - now) / 1000));
    return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
}

/**
 * What one slot looks like:
 *   past    the day is over, nothing to book
 *   mine    the volunteer booked this shift
 *   held    the volunteer is holding a spot right now (yellow)
 *   full    every spot is taken
 *   open    at least one spot is free
 * Also returns how many spots are still free, counting the volunteer's own hold or booking.
 */
export function slotState({ iso, slot, today, hold, bookings, now, capacity = SHIFT_CAPACITY }) {
    const isMine = bookings.some(b => b.iso === iso && b.slot === slot);
    const isHeld = holdActive(hold, now) && hold.iso === iso && hold.slot === slot;
    const taken = Math.min(capacity, sampleFilled(iso, slot, capacity) + (isMine || isHeld ? 1 : 0));
    const spotsLeft = capacity - taken;
    let state = 'open';
    if (iso < today) state = 'past';
    else if (isMine) state = 'mine';
    else if (isHeld) state = 'held';
    else if (spotsLeft === 0) state = 'full';
    return { state, spotsLeft, taken, capacity };
}
