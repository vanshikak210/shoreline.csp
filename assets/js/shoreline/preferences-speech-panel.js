// Read Aloud card on /shoreline/preferences: the on/off switch, voice, speed and pitch.
// Voices come from this browser, so the list differs between devices.

import { SPEECH_RATE, SPEECH_PITCH } from './preferences-model.js';
import { speak, speechSupported, pageLanguage, pageSpeechLocale, voiceForPage } from './read-aloud.js';
import { voicesForPage } from './read-aloud-model.js';
import { LANGUAGES } from './preferences-model.js';

const $ = id => document.getElementById(id);
const SAMPLE = 'This is how Shoreline pages will sound when they are read aloud.';

function setRange(input, { min, max, step }) {
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
}

function languageName(code) {
    if (code === 'en') return 'English';
    return LANGUAGES.find(language => language.value === code)?.label || code;
}

/** Voices for the page language first (most natural on top), then every other voice. */
function fillVoices(select, selected) {
    const all = window.speechSynthesis.getVoices();
    const forPage = voicesForPage(all, pageSpeechLocale());
    const others = all.filter(voice => !forPage.includes(voice))
        .sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
    select.innerHTML = '';
    select.add(new Option('Automatic: most natural voice for the page language (recommended)', ''));
    [...forPage, ...others].forEach(voice => select.add(new Option(`${voice.name} (${voice.lang})`, voice.name)));
    select.value = selected;
    // A voice saved on another device may be missing here; the default is used instead.
    if (select.value !== selected) select.value = '';
}

export function createSpeechPanel({ getDraft, update }) {
    if (!speechSupported()) {
        $('readAloudUnsupported').hidden = false;
        $('readAloudFields').hidden = true;
        $('testVoiceBtn').hidden = true;
        return { render() {} };
    }

    setRange($('prefRate'), SPEECH_RATE);
    setRange($('prefPitch'), SPEECH_PITCH);
    fillVoices($('prefVoice'), getDraft().readAloud.voice);
    // Chrome loads its voices after the page does.
    window.speechSynthesis.addEventListener('voiceschanged', () => {
        fillVoices($('prefVoice'), getDraft().readAloud.voice);
        describeVoice(getDraft().readAloud);
    });

    const change = changes => update({ readAloud: { ...getDraft().readAloud, ...changes } });
    $('prefReadAloud').addEventListener('change', event => change({ enabled: event.target.checked }));
    $('prefListenButtons').addEventListener('change', event => change({ listenButtons: event.target.checked }));
    $('prefVoice').addEventListener('change', event => change({ voice: event.target.value }));
    $('prefRate').addEventListener('input', event => change({ rate: Number(event.target.value) }));
    $('prefPitch').addEventListener('input', event => change({ pitch: Number(event.target.value) }));
    $('testVoiceBtn').addEventListener('click', () => speak(SAMPLE, getDraft().readAloud));

    // Which voice will read this page, so people know what "Automatic" picked.
    const describeVoice = readAloud => {
        const voice = voiceForPage(readAloud);
        const language = languageName(pageLanguage());
        $('voiceNote').textContent = voice
            ? `${language} pages are read by ${voice.name}.`
            : `This device has no ${language} voice, so pages may be read in another language's voice. `
              + 'You can add voices in your device\u2019s language or speech settings.';
    };

    return {
        render({ readAloud }) {
            describeVoice(readAloud);
            $('prefReadAloud').checked = readAloud.enabled;
            $('prefListenButtons').checked = readAloud.listenButtons;
            if ($('prefVoice').value !== readAloud.voice) $('prefVoice').value = readAloud.voice;
            $('prefRate').value = String(readAloud.rate);
            $('prefPitch').value = String(readAloud.pitch);
            $('prefRateValue').textContent = `${readAloud.rate}×`;
            $('prefPitchValue').textContent = `${readAloud.pitch}×`;
        },
    };
}
