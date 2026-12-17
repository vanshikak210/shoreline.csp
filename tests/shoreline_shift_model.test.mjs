// Volunteer shift calendar rules (pure model): monthly weekday grid, 3 volunteers per shift,
// 10-minute hold on a slot.
// Run: node --test tests/shoreline_shift_model.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import {
    SHIFT_CAPACITY, HOLD_MINUTES, monthGrid, shiftMonth, sampleFilled,
    startHold, holdActive, countdownLabel, slotState,
} from '../assets/js/shoreline/shift-model.js';

test('Shoreline allows three volunteers per shift and a 10 minute hold', () => {
    assert.equal(SHIFT_CAPACITY, 3);
    assert.equal(HOLD_MINUTES, 10);
});

test('December 2026 is five weeks of Monday to Friday, starting on Tuesday the 1st', () => {
    const weeks = monthGrid(2026, 12);
    assert.equal(weeks.length, 5);
    assert.deepEqual(weeks[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
    assert.deepEqual(weeks[4], ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null]);
});

test('weekends never appear and every weekday of the month appears once', () => {
    const days = monthGrid(2026, 2).flat().filter(Boolean);
    assert.equal(days.length, 20);
    assert.equal(new Set(days).size, 20);
    for (const iso of days) {
        const [y, m, d] = iso.split('-').map(Number);
        const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
        assert.ok(dow >= 1 && dow <= 5, `${iso} is a weekend`);
    }
});

test('a month that starts on a weekend still begins in its first Monday column', () => {
    // 2026-08-01 is a Saturday, so the first weekday is Monday the 3rd.
    assert.deepEqual(monthGrid(2026, 8)[0], ['2026-08-03', '2026-08-04', '2026-08-05', '2026-08-06', '2026-08-07']);
});

test('monthGrid fails fast on a bad month', () => {
    assert.throws(() => monthGrid(2026, 13), RangeError);
    assert.throws(() => monthGrid(2026, 0), RangeError);
    assert.throws(() => monthGrid('2026', 5), RangeError);
});

test('shiftMonth rolls over the year in both directions', () => {
    assert.deepEqual(shiftMonth({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
    assert.deepEqual(shiftMonth({ year: 2026, month: 1 }, -1), { year: 2025, month: 12 });
    assert.deepEqual(shiftMonth({ year: 2026, month: 6 }, 1), { year: 2026, month: 7 });
});

test('sample sign-ups are repeatable and never above the shift capacity', () => {
    for (const iso of monthGrid(2026, 12).flat().filter(Boolean)) {
        for (const slot of ['morning', 'afternoon']) {
            const filled = sampleFilled(iso, slot);
            assert.equal(filled, sampleFilled(iso, slot));
            assert.ok(filled >= 0 && filled <= SHIFT_CAPACITY);
        }
    }
});

test('a hold lasts ten minutes and then stops counting', () => {
    const hold = startHold('2026-12-22', 'morning', 1_000_000);
    assert.equal(holdActive(hold, 1_000_000 + 9 * 60000 + 59000), true);
    assert.equal(holdActive(hold, 1_000_000 + 10 * 60000), false);
    assert.equal(holdActive(null, 0), false);
});

test('the countdown reads m:ss and never goes below zero', () => {
    const hold = startHold('2026-12-22', 'morning', 0);
    assert.equal(countdownLabel(hold, 0), '10:00');
    assert.equal(countdownLabel(hold, 9 * 60000 + 21000), '0:39');
    assert.equal(countdownLabel(hold, 11 * 60000), '0:00');
});

test('startHold rejects an unknown slot', () => {
    assert.throws(() => startHold('2026-12-22', 'evening', 0), RangeError);
});

// A slot with no sample volunteers, so the tests control the numbers.
const emptyDay = (() => {
    for (const iso of monthGrid(2026, 12).flat().filter(Boolean)) {
        if (sampleFilled(iso, 'morning') === 0) return iso;
    }
    throw new Error('no empty sample slot found');
})();
const base = { today: '2026-12-01', hold: null, bookings: [], now: 0 };

test('an open slot with nobody signed up has all three spots free', () => {
    assert.deepEqual(slotState({ ...base, iso: emptyDay, slot: 'morning' }),
        { state: 'open', spotsLeft: 3, taken: 0, capacity: 3 });
});

test('holding a slot turns it yellow and uses one spot while the hold lasts', () => {
    const hold = startHold(emptyDay, 'morning', 0);
    const held = slotState({ ...base, iso: emptyDay, slot: 'morning', hold });
    assert.equal(held.state, 'held');
    assert.equal(held.spotsLeft, 2);
    const expired = slotState({ ...base, iso: emptyDay, slot: 'morning', hold, now: 11 * 60000 });
    assert.equal(expired.state, 'open');
    assert.equal(expired.spotsLeft, 3);
});

test('a hold only colors its own slot', () => {
    const hold = startHold(emptyDay, 'morning', 0);
    assert.notEqual(slotState({ ...base, iso: emptyDay, slot: 'afternoon', hold }).state, 'held');
});

test('a booked shift shows as mine and uses one spot', () => {
    const mine = slotState({ ...base, iso: emptyDay, slot: 'morning', bookings: [{ iso: emptyDay, slot: 'morning' }] });
    assert.equal(mine.state, 'mine');
    assert.equal(mine.spotsLeft, 2);
});

test('a slot with three volunteers is full, and past days are past', () => {
    const fullDay = monthGrid(2026, 12).flat().filter(Boolean).find(iso => sampleFilled(iso, 'afternoon') === 3);
    assert.ok(fullDay, 'the sample data should include a full shift in December');
    assert.equal(slotState({ ...base, iso: fullDay, slot: 'afternoon' }).state, 'full');
    assert.equal(slotState({ ...base, iso: '2026-11-30', slot: 'morning' }).state, 'past');
});
