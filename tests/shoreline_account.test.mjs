// Shoreline account types, preferences and admin analytics (pure models).
// Run: node --test tests/shoreline_account.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import { isShorelineAdmin, accountType, accountTabs } from '../assets/js/shoreline/account-model.js';
import { normalizePreferences, preferenceAttributes, DEFAULT_PREFERENCES, translateCookieDomains } from '../assets/js/shoreline/preferences-model.js';
import { toBars, surveyBreakdown, signupsByMonth, headlineStats, roundHours } from '../assets/js/shoreline/analytics-model.js';

const tabIds = user => accountTabs(user).map(tab => tab.id);

test('a Flask user with role Admin is an admin account, any casing', () => {
    assert.equal(isShorelineAdmin({ role: 'Admin' }), true);
    assert.equal(isShorelineAdmin({ role: ' admin ' }), true);
    assert.equal(accountType({ role: 'Admin' }), 'admin');
});

test('users without the Admin role are regular accounts', () => {
    for (const user of [{ role: 'User' }, { role: 'Teacher' }, {}, null, undefined]) {
        assert.equal(isShorelineAdmin(user), false);
        assert.equal(accountType(user), 'user');
    }
});

test('regular users get Profile and Preferences tabs', () => {
    assert.deepEqual(tabIds({ role: 'User' }), ['profile', 'preferences']);
});

test('admins also get the Analytics tab, last', () => {
    assert.deepEqual(tabIds({ role: 'Admin' }), ['profile', 'preferences', 'analytics']);
    assert.equal(accountTabs({ role: 'Admin' })[2].path, '/shoreline/analytics');
});

test('tabs never expose the adminOnly flag to the page', () => {
    assert.ok(accountTabs({ role: 'Admin' }).every(tab => !('adminOnly' in tab)));
});

test('missing or tampered saved preferences fall back to defaults', () => {
    assert.deepEqual(normalizePreferences(null), DEFAULT_PREFERENCES);
    assert.deepEqual(normalizePreferences('junk'), DEFAULT_PREFERENCES);
    assert.deepEqual(
        normalizePreferences({ language: '<script>', textSize: 'huge', highContrast: 'yes', reduceMotion: 1 }),
        DEFAULT_PREFERENCES,
    );
});

test('valid preferences are kept', () => {
    const prefs = {
        language: 'es', textSize: 'xlarge', highContrast: true, reduceMotion: true,
        theme: 'custom', customColors: { page: '#101820', text: '#f0f0f0', accent: '#fcb900' }, font: 'atkinson',
        savedThemes: [{ name: 'Night', colors: { page: '#101820', text: '#f0f0f0', accent: '#fcb900' }, font: 'atkinson' }],
        readAloud: { enabled: true, listenButtons: false, voice: 'Samantha', rate: 1.2, pitch: 0.9 },
    };
    assert.deepEqual(normalizePreferences({ ...prefs, extra: 'dropped' }), prefs);
});

test('default look sets no page attributes; chosen looks set one each', () => {
    assert.deepEqual(preferenceAttributes(DEFAULT_PREFERENCES), {
        'data-sl-text-size': null, 'data-sl-contrast': null, 'data-sl-motion': null,
    });
    assert.deepEqual(preferenceAttributes({ textSize: 'large', highContrast: true, reduceMotion: true }), {
        'data-sl-text-size': 'large', 'data-sl-contrast': 'high', 'data-sl-motion': 'reduce',
    });
});

test('bars sort largest first and scale to the largest value', () => {
    const bars = toBars([{ label: 'La Jolla', count: 2 }, { label: 'Pacific Beach', count: 4 }, { label: '', count: 9 }]);
    assert.deepEqual(bars, [
        { label: 'Pacific Beach', value: 4, percent: 100 },
        { label: 'La Jolla', value: 2, percent: 50 },
    ]);
});

test('bars tolerate a malformed payload', () => {
    assert.deepEqual(toBars(undefined), []);
    assert.deepEqual(toBars([{ label: 'Event', hours: 'NaN' }], 'hours'), [{ label: 'Event', value: 0, percent: 0 }]);
});

test('survey breakdown keeps a fixed order and shares of all answers', () => {
    assert.deepEqual(surveyBreakdown({ donate: 1, volunteer: 3, none: 0 }), {
        total: 4,
        rows: [
            { label: 'Volunteer', value: 3, percent: 75 },
            { label: 'Donate', value: 1, percent: 25 },
            { label: 'Just browsing', value: 0, percent: 0 },
        ],
    });
    assert.equal(surveyBreakdown(null).total, 0);
});

test('sign-ups by month run oldest first with readable labels', () => {
    const rows = signupsByMonth({ by_month: [{ month: '2026-11', count: 4 }, { month: '2026-10', count: 2 }, { month: 'bad', count: 7 }] });
    assert.deepEqual(rows, [
        { label: 'Oct 2026', value: 2, percent: 50 },
        { label: 'Nov 2026', value: 4, percent: 100 },
    ]);
});

test('headline stats read the payload and round hours', () => {
    assert.deepEqual(headlineStats({ members: 5, hours: { total: 12.499999, shifts: 6, volunteers: 3 } }),
        { members: 5, totalHours: 12.5, shifts: 6, volunteers: 3 });
    assert.deepEqual(headlineStats({}), { members: 0, totalHours: 0, shifts: 0, volunteers: 0 });
    assert.equal(roundHours(-3), 0);
});

test('translate cookies are cleared on the host and every parent domain', () => {
    assert.deepEqual(translateCookieDomains('shoreline.opencodingsociety.com'),
        ['shoreline.opencodingsociety.com', 'opencodingsociety.com']);
    assert.deepEqual(translateCookieDomains('localhost'), []);
    assert.deepEqual(translateCookieDomains('127.0.0.1'), []);
    assert.deepEqual(translateCookieDomains(''), []);
});

// ── Themes, fonts and read-aloud (theme-model.js, read-aloud-model.js) ──
import { THEMES, themeVariables, customPalette, normalizeSavedThemes, mixColors, isDarkColor, SAVED_THEME_LIMIT } from '../assets/js/shoreline/theme-model.js';
import { speechChunks, pickVoice } from '../assets/js/shoreline/read-aloud-model.js';

test('Shoreline theme and font leave every variable to the stylesheet', () => {
    const variables = themeVariables(normalizePreferences(null));
    assert.ok(Object.values(variables).every(value => value === null));
});

test('a preset theme sets its palette, and dark presets ask for dark form controls', () => {
    const variables = themeVariables(normalizePreferences({ theme: 'midnight' }));
    const midnight = THEMES.find(theme => theme.id === 'midnight').palette;
    assert.equal(variables['--sl-page'], midnight.page);
    assert.equal(variables['--sl-accent'], midnight.accent);
    assert.equal(variables['color-scheme'], 'dark');
    assert.equal(themeVariables(normalizePreferences({ theme: 'sand' }))['color-scheme'], null);
});

test('high contrast overrides the theme colors but keeps the chosen font', () => {
    const variables = themeVariables(normalizePreferences({ theme: 'midnight', highContrast: true, font: 'atkinson' }));
    assert.equal(variables['--sl-page'], null);
    assert.match(variables['--sl-body-font'], /Atkinson/);
});

test('custom themes build a full palette from three picked colors', () => {
    const palette = customPalette({ page: '#000000', text: '#ffffff', accent: '#ff0000' });
    assert.equal(palette.page, '#000000');
    assert.equal(palette.accent, '#ff0000');
    assert.ok(isDarkColor(palette.page));
    assert.ok(Object.values(palette).every(value => /^#[0-9a-f]{6}$/.test(value)));
    assert.equal(themeVariables(normalizePreferences({ theme: 'custom', customColors: palette }))['--sl-page'], '#000000');
});

test('bad saved colors, themes and fonts fall back to Shoreline defaults', () => {
    const prefs = normalizePreferences({ theme: 'neon', font: 'comic', customColors: { page: 'red', text: '#12345' } });
    assert.equal(prefs.theme, 'shoreline');
    assert.equal(prefs.font, 'shoreline');
    assert.deepEqual(prefs.customColors, DEFAULT_PREFERENCES.customColors);
});

test('saved themes need a name, drop duplicate names and stop at the limit', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ name: `Theme ${i}`, colors: {}, font: 'serif' }));
    assert.equal(normalizeSavedThemes(many).length, SAVED_THEME_LIMIT);
    const cleaned = normalizeSavedThemes([{ name: ' Calm ' }, { name: 'calm' }, { name: '' }, null, 'x']);
    assert.deepEqual(cleaned.map(theme => theme.name), ['Calm']);
    assert.equal(cleaned[0].font, 'shoreline');
});

test('mixing colors blends each channel', () => {
    assert.equal(mixColors('#000000', '#ffffff', 0.5), '#808080');
    assert.equal(mixColors('#123456', '#abcdef', 0), '#123456');
});

test('read-aloud settings are clamped to usable speeds', () => {
    const prefs = normalizePreferences({ readAloud: { enabled: true, rate: 9, pitch: 'loud', voice: 42 } });
    assert.deepEqual(prefs.readAloud, { enabled: true, listenButtons: true, voice: '', rate: 2, pitch: 1 });
});

test('listen buttons are on unless someone turns them off', () => {
    assert.equal(normalizePreferences(null).readAloud.listenButtons, true);
    assert.equal(normalizePreferences({ readAloud: { listenButtons: 'no' } }).readAloud.listenButtons, true);
    assert.equal(normalizePreferences({ readAloud: { listenButtons: false } }).readAloud.listenButtons, false);
});

test('speech is split at sentence ends into short chunks', () => {
    const text = 'First sentence here. Second one! ' + 'word '.repeat(80);
    const chunks = speechChunks(text, 60);
    assert.ok(chunks.length > 2);
    assert.ok(chunks.every(chunk => chunk.length <= 60));
    assert.equal(chunks[0], 'First sentence here. Second one!');
    assert.deepEqual(speechChunks('   '), []);
});

test('a saved voice is used only when this device has it', () => {
    const voices = [{ name: 'Samantha' }, { name: 'Daniel' }];
    assert.equal(pickVoice(voices, 'Daniel').name, 'Daniel');
    assert.equal(pickVoice(voices, 'Missing'), null);
    assert.equal(pickVoice(voices, ''), null);
});

test('signing in keeps device choices when the account has none, else follows the account', async () => {
    const { accountSyncAction } = await import('../assets/js/shoreline/preferences-model.js');
    const local = normalizePreferences({ theme: 'sand' });
    assert.equal(accountSyncAction({ remote: null, local, unsynced: false }), 'upload');
    assert.equal(accountSyncAction({ remote: { theme: 'midnight' }, local, unsynced: false }), 'download');
    assert.equal(accountSyncAction({ remote: { theme: 'sand' }, local, unsynced: false }), 'none');
    // A save that never reached the account wins over the account's older copy.
    assert.equal(accountSyncAction({ remote: { theme: 'midnight' }, local, unsynced: true }), 'upload');
});

test('the brand and place names are split out so translation can skip them', async () => {
    const { nameSegments } = await import('../assets/js/shoreline/protected-names.js');
    // Spaces around a name stay inside it, so translation can't glue words to it.
    assert.deepEqual(nameSegments("Shoreline's Compass Station in San Diego"), [
        { text: 'Shoreline', name: true }, { text: "'s", name: false }, { text: ' Compass Station ', name: true },
        { text: 'in', name: false }, { text: ' San Diego', name: true },
    ]);
    assert.deepEqual(nameSegments('No names here'), [{ text: 'No names here', name: false }]);
    // Whole words only: "Shorelines" is not the brand name.
    assert.deepEqual(nameSegments('Shorelines'), [{ text: 'Shorelines', name: false }]);
});

// ── Natural voices per language, pauses, and follow-along positions (read-aloud-model.js) ──
test('the most natural voice for the page language is chosen, never a novelty voice', async () => {
    const { rankVoices, chooseVoice } = await import('../assets/js/shoreline/read-aloud-model.js');
    const voices = [
        { name: 'Zarvox', lang: 'en-US', localService: true },
        { name: 'Samantha', lang: 'en-US', localService: true },
        { name: 'Ava (Premium)', lang: 'en-US', localService: true },
        { name: 'Google español', lang: 'es-ES', localService: false },
        { name: 'Mónica', lang: 'es_ES', localService: true },
    ];
    assert.equal(rankVoices(voices, 'en')[0].name, 'Ava (Premium)');
    assert.equal(rankVoices(voices, 'en').at(-1).name, 'Zarvox');
    // On-device voices win over Chrome's online ones: they report words and keep playing.
    assert.equal(chooseVoice(voices, '', 'es').name, 'Mónica');
    // A chosen English voice is kept for English pages but not used to read Spanish.
    assert.equal(chooseVoice(voices, 'Samantha', 'en').name, 'Samantha');
    assert.equal(chooseVoice(voices, 'Samantha', 'es').name, 'Mónica');
    assert.equal(chooseVoice(voices, '', 'te'), null);
    // The online voice is still used when it is the only one for the language.
    assert.equal(chooseVoice([{ name: 'Google 日本語', lang: 'ja-JP', localService: false }], '', 'ja').name, 'Google 日本語');
});

test('English pages are read in a US voice unless the browser asks for another region', async () => {
    const { chooseVoice, speechLocale } = await import('../assets/js/shoreline/read-aloud-model.js');
    assert.equal(speechLocale('en', []), 'en-us');
    assert.equal(speechLocale('en', ['en-GB', 'en']), 'en-gb');
    assert.equal(speechLocale('es', ['en-US']), 'es-us');
    assert.equal(speechLocale('fa', []), 'fa');
    const voices = [
        { name: 'Google UK English Female', lang: 'en-GB', localService: false },
        { name: 'Daniel', lang: 'en-GB', localService: true },
        { name: 'Samantha', lang: 'en-US', localService: true },
    ];
    assert.equal(chooseVoice(voices, '', speechLocale('en', [])).name, 'Samantha');
});

test('Persian is read by an Arabic voice when the device has no Persian one', async () => {
    const { chooseVoice } = await import('../assets/js/shoreline/read-aloud-model.js');
    const voices = [
        { name: 'Lekha', lang: 'hi-IN', localService: true },
        { name: 'Geeta', lang: 'te-IN', localService: true },
        { name: 'Majed', lang: 'ar-001', localService: true },
        { name: 'Samantha', lang: 'en-US', localService: true },
    ];
    assert.equal(chooseVoice(voices, '', 'fa').name, 'Majed');
    assert.equal(chooseVoice([...voices, { name: 'Dilara', lang: 'fa-IR', localService: true }], '', 'fa').name, 'Dilara');
    // An English voice is never used for these pages, even when it was picked in Preferences.
    assert.equal(chooseVoice(voices, 'Samantha', 'fa').name, 'Majed');
    // Hindi is read by a Hindi voice (a Telugu voice is silent on Hindi text).
    assert.equal(chooseVoice(voices, '', 'hi-in').name, 'Lekha');
    assert.equal(chooseVoice(voices.filter(v => v.name !== 'Lekha'), '', 'hi-in'), null);
});

test('words are found in languages written without spaces', async () => {
    const { wordAt } = await import('../assets/js/shoreline/read-aloud-model.js');
    const text = '我们帮助社区';
    const word = wordAt(text, 0, 'zh');
    assert.ok(word.end > 0 && word.end < text.length, `expected one word, got ${text.slice(word.start, word.end)}`);
    assert.deepEqual(wordAt('Shoreline community', 0, 'en'), { start: 0, end: 9 });
});

test('headings and labels end with a pause instead of running into the next line', async () => {
    const { speakableText } = await import('../assets/js/shoreline/read-aloud-model.js');
    assert.equal(speakableText('Our Impact\nWhat we did.\n\nDonate'), 'Our Impact. What we did. Donate.');
});

test('Hindi, Chinese and Urdu pages pause with their own full stop, never a spoken "dot"', async () => {
    const { composeReading, sentenceStop, speechChunks } = await import('../assets/js/shoreline/read-aloud-model.js');
    assert.equal(sentenceStop('hi'), '।');
    assert.equal(sentenceStop('zh-CN'), '。');
    assert.equal(sentenceStop('fa'), '.');
    const heading = {}, body = {};
    const hindi = composeReading([
        { text: 'हम क्या करते हैं', block: heading },
        { text: 'उपयोग करना।', block: body },
        { text: 'Shoreline', block: {} },
    ], '।').text;
    assert.equal(hindi, 'हम क्या करते हैं। उपयोग करना। Shoreline');
    // A danda ends a sentence, so long Hindi text splits there.
    assert.deepEqual(speechChunks('पहला वाक्य। दूसरा वाक्य।', 12), ['पहला वाक्य।', 'दूसरा वाक्य।']);
});

test('page text pieces join with pauses and keep track of where each letter came from', async () => {
    const { composeReading, wordAt } = await import('../assets/js/shoreline/read-aloud-model.js');
    const blockA = {};
    const blockB = {};
    const reading = composeReading([
        { text: '  Need   Help', block: blockA },
        { text: '?', block: blockA },
        { text: 'Find shelter', block: blockB },
        { text: 'Pick a shift', block: {} },
    ]);
    assert.equal(reading.text, 'Need Help? Find shelter. Pick a shift');
    assert.deepEqual(reading.positions[0], { piece: 0, offset: 2 });
    assert.equal(reading.positions[reading.text.indexOf('Find') - 1], null);  // added pause space
    const find = wordAt(reading.text, reading.text.indexOf('shelter'));
    assert.equal(reading.text.slice(find.start, find.end), 'shelter');
    const brand = wordAt('Shoreline’s team', 0);
    assert.equal('Shoreline’s team'.slice(brand.start, brand.end), 'Shoreline’s');
});

test('chunk offsets point back into the text they came from', async () => {
    const { speechChunkRanges } = await import('../assets/js/shoreline/read-aloud-model.js');
    const text = 'One sentence. Two sentence! ' + 'many words '.repeat(30);
    const ranges = speechChunkRanges(text, 50);
    assert.equal(text.slice(ranges[0].start, ranges[0].end), 'One sentence. Two sentence!');
    assert.ok(ranges.every(({ start, end }) => end - start <= 50 && text[start] !== ' ' && text[end - 1] !== ' '));
});

test('a slow backend gives way after the time limit instead of blocking the page', async () => {
    const { settleWithin } = await import('../assets/js/shoreline/preferences-model.js');
    const never = new Promise(() => {});
    assert.equal(await settleWithin(never, 20, 'slow'), 'slow');
    assert.equal(await settleWithin(Promise.resolve('account'), 1000, 'slow'), 'account');
    await assert.rejects(settleWithin(Promise.reject(new Error('saved nothing')), 1000, 'slow'), /saved nothing/);
});
