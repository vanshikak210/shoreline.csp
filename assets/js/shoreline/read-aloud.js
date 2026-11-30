// Read aloud on Shoreline pages, set up in /shoreline/preferences:
// - a speaker button beside each heading reads that card or section (on by default);
// - an optional floating button reads the selected text, or the whole page.
// The sentence and word being read are highlighted on the page (read-aloud-highlight.js).
// Uses the browser's speech synthesis, so nothing leaves the device.

import { speechChunkRanges, speakableText, wordAt, chooseVoice, speechLocale, sentenceStop } from './read-aloud-model.js';
import {
    collectReading, pageRange, showHighlight, clearHighlights, keepInView, SENTENCE_HIGHLIGHT, WORD_HIGHLIGHT,
} from './read-aloud-highlight.js';

const BUTTON_ID = 'shorelineReadAloud';
const READ_LABEL = 'Read aloud';
const STOP_LABEL = 'Stop reading';

export function speechSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

/** What the floating button reads: account pages their main column, other pages everything but header and footer. */
function pageRoots() {
    const main = document.querySelector('.sl-account__main');
    if (main) return [main];
    const site = document.querySelector('.shoreline-site');
    if (!site) return [document.body];
    return [...site.children].filter(el => !el.matches('.sl-header, .sl-footer, script, style, #' + BUTTON_ID));
}

/** The selected text as a range, or null when nothing is selected. */
function selectedRange() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) return null;
    return selection.getRangeAt(0);
}

export function stopSpeaking() {
    if (speechSupported()) window.speechSynthesis.cancel();
}

/** The language the page is shown in: the Shoreline translation, else English. */
export function pageLanguage() {
    return document.documentElement.getAttribute('data-translate-lang') || 'en';
}

/** The locale voices are chosen for, e.g. en-US for an English page. */
export function pageSpeechLocale() {
    return speechLocale(pageLanguage(), navigator.languages || []);
}

/** The voice that will read this page (null = browser default), for the Preferences note. */
export function voiceForPage(settings) {
    return speechSupported() ? chooseVoice(window.speechSynthesis.getVoices(), settings.voice, pageSpeechLocale()) : null;
}

const VOICE_NOTE_ID = 'shorelineVoiceNote';

/** English name of a language code, e.g. 'fa' → 'Persian'. */
function languageName(lang) {
    try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(lang.split('-')[0]) || lang; } catch (_) { return lang; }
}

/**
 * Tell the person this device can't read the page language. Without a matching voice the
 * browser would use an English one, which reads only the English names and skips the rest.
 */
function showMissingVoiceNote(lang) {
    let note = document.getElementById(VOICE_NOTE_ID);
    if (!note) {
        note = document.createElement('div');
        note.id = VOICE_NOTE_ID;
        note.className = 'sl-voice-note';
        note.setAttribute('role', 'status');
        (document.querySelector('.shoreline-site') || document.body).appendChild(note);
    }
    note.textContent = `This browser has no ${languageName(lang)} voice, so it can't read this page aloud. `
        + 'Microsoft Edge includes voices for most languages, or you can add one in your device\'s speech settings.';
    clearTimeout(note.hideTimer);
    note.hidden = false;
    note.hideTimer = setTimeout(() => { note.hidden = true; }, 9000);
}

// Each reading gets a number; events from an earlier, cancelled reading are ignored, so
// they can't clear the new reading's highlight or reset its button.
let session = 0;

/**
 * Speak `text` in short utterances with the saved settings; `onDone` runs once when it
 * finishes or is stopped. With `reading` (from collectReading), the sentence and word being
 * spoken are highlighted on the page. The voice follows the page language (chooseVoice).
 */
function speakText(text, settings, onDone, reading = null) {
    if (!speechSupported()) return false;
    const synth = window.speechSynthesis;
    const current = ++session;
    synth.cancel();
    clearHighlights();
    const ranges = speechChunkRanges(text);
    if (!ranges.length) { onDone(); return false; }
    const lang = pageSpeechLocale();
    const voices = synth.getVoices();
    const voice = chooseVoice(voices, settings.voice, lang);
    // With no matching voice the browser would read with its English one, which only says
    // the English names (VS Code's preview browser lists no voices at all). The list is
    // requested on page load (warmVoices), so an empty one here means there are none.
    const english = lang.startsWith('en');
    if (!voice && (voices.length || !english)) { showMissingVoiceNote(lang); onDone(); return false; }
    let finished = false;
    const finish = () => {
        if (current !== session || finished) return;
        finished = true;
        clearHighlights();
        onDone();
    };
    ranges.forEach(({ start, end }, index) => {
        const utterance = new SpeechSynthesisUtterance(text.slice(start, end));
        utterance.lang = voice ? voice.lang : lang;
        if (voice) utterance.voice = voice;
        utterance.rate = settings.rate;
        utterance.pitch = settings.pitch;
        if (reading) {
            utterance.onstart = () => {
                if (current !== session) return;
                const sentence = pageRange(reading, start, end);
                showHighlight(SENTENCE_HIGHLIGHT, sentence);
                showHighlight(WORD_HIGHLIGHT, null);
                if (sentence) keepInView(sentence);
            };
            utterance.onboundary = event => {
                if (current !== session || event.name !== 'word') return;
                const word = wordAt(text, start + event.charIndex, lang);
                showHighlight(WORD_HIGHLIGHT, pageRange(reading, word.start, word.end));
            };
        }
        if (index === ranges.length - 1) utterance.onend = finish;
        utterance.onerror = finish;
        synth.speak(utterance);
    });
    return true;
}

/** Speak plain text (e.g. the Test voice sample), without page highlighting. */
export function speak(text, settings, onDone = () => {}) {
    return speakText(speakableText(text, sentenceStop(pageLanguage())), settings, onDone);
}

/** Read page content aloud with follow-along highlighting; `range` limits it to a selection. */
export function readAloud(roots, settings, onDone = () => {}, range = null) {
    const reading = collectReading(roots, range, sentenceStop(pageLanguage()));
    return speakText(reading.text, settings, onDone, reading);
}

// ── Listen buttons: a speaker button beside each heading that reads the heading's block ──
const LISTEN_CLASS = 'sl-listen';
const HEADINGS = '.shoreline-site h1, .shoreline-site h2, .shoreline-site h3';
// Site chrome and the account menu are navigation, not content to listen to. Number tiles
// (.ocs__grid-cell--accent) are too small for a button; their section's button reads them.
const SKIP = '.sl-header, .sl-footer, .sl-account__sidebar, .sl-avatar, .ocs__grid-cell--accent';
// The block a heading introduces: its card, else its section or banner.
const BLOCKS = '.ocs__grid-cell, .ocs__card, .sl-account__head, .sl-section, .sl-hero, section';

const SPEAKER_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">'
    + '<path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3z"/>'
    + '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
const STOP_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">'
    + '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';

let activeListenButton = null;

function setListening(button, listening) {
    const title = button.dataset.title;
    button.innerHTML = listening ? STOP_ICON : SPEAKER_ICON;
    button.setAttribute('aria-pressed', String(listening));
    button.setAttribute('aria-label', listening ? `Stop reading ${title}` : `Listen to ${title}`);
    button.title = listening ? 'Stop reading' : 'Listen';
}

function addListenButton(heading, settings) {
    const title = heading.textContent.trim();
    if (!title) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = LISTEN_CLASS;
    button.dataset.title = title;
    // Google Translate must not rewrite the icon-only button.
    button.setAttribute('translate', 'no');
    setListening(button, false);
    button.addEventListener('click', () => {
        const wasActive = activeListenButton === button;
        stopSpeaking();
        if (activeListenButton) setListening(activeListenButton, false);
        activeListenButton = null;
        if (wasActive) return;
        const block = heading.closest(BLOCKS) || heading.parentElement;
        // Collected at click time, so a translated page is read in its new language.
        const done = () => { setListening(button, false); if (activeListenButton === button) activeListenButton = null; };
        if (readAloud([block], button.settings, done)) {
            activeListenButton = button;
            setListening(button, true);
        }
    });
    button.settings = settings;
    heading.appendChild(button);
}

/** Add (or remove) listen buttons beside every content heading; safe to call again. */
export function mountListenButtons(settings) {
    const existing = document.querySelectorAll(`.${LISTEN_CLASS}`);
    if (!settings.listenButtons || !speechSupported()) {
        existing.forEach(button => button.remove());
        return;
    }
    existing.forEach(button => { button.settings = settings; });
    document.querySelectorAll(HEADINGS).forEach(heading => {
        if (heading.closest(SKIP) || heading.querySelector(`.${LISTEN_CLASS}`)) return;
        addListenButton(heading, settings);
    });
}

/** Chrome loads its voice list only after it is first asked for, so ask on page load. */
function warmVoices() {
    if (!speechSupported() || warmVoices.done) return;
    warmVoices.done = true;
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener('voiceschanged', () => window.speechSynthesis.getVoices());
}

/** Add, update or remove the floating Read aloud button to match the settings. */
export function mountReadAloud(settings) {
    warmVoices();
    mountListenButtons(settings);
    let button = document.getElementById(BUTTON_ID);
    if (!settings.enabled || !speechSupported()) {
        if (button) { stopSpeaking(); button.remove(); }
        return;
    }
    if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.id = BUTTON_ID;
        button.className = 'ocs__btn medium accent fill sl-read-aloud';
        (document.querySelector('.shoreline-site') || document.body).appendChild(button);
    }
    const setReading = reading => {
        button.textContent = reading ? STOP_LABEL : READ_LABEL;
        button.setAttribute('aria-pressed', String(reading));
    };
    setReading(window.speechSynthesis.speaking);
    button.onclick = () => {
        if (window.speechSynthesis.speaking) { stopSpeaking(); setReading(false); return; }
        const selection = selectedRange();
        const roots = selection ? [selection.commonAncestorContainer.parentElement || selection.commonAncestorContainer] : pageRoots();
        if (readAloud(roots, settings, () => setReading(false), selection)) setReading(true);
    };
}
