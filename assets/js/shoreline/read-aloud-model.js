// Pure helpers for read-aloud (read-aloud.js does the speaking).

export const CHUNK_LIMIT = 220;

// Sentence-ending marks, including Hindi's danda (।), Urdu's full stop (۔) and the
// Arabic-script question mark (؟), so those pages split and pause at sentence ends too.
const SENTENCE = /[^.!?。！？।॥؟۔]+[.!?。！？।॥؟۔]*\s*|[.!?。！？।॥؟۔]+\s*/g;
const ENDS_SENTENCE = /[.!?:;…。！？।॥؟۔]$/;
// The mark added after a heading or label so it is read with a pause. Voices for these
// languages say a Latin "." aloud as "dot", so each gets its own full stop.
const SENTENCE_STOPS = { hi: '।', mr: '।', ne: '।', zh: '。', ja: '。', ur: '۔' };

/** The full stop to add after a heading or label in this language. */
export function sentenceStop(lang) {
    return SENTENCE_STOPS[String(lang || '').toLowerCase().split(/[-_]/)[0]] || '.';
}

/**
 * Where to split text into utterances: [{start, end}] offsets, cut at sentence ends
 * (falling back to spaces) and trimmed. Chrome stops speaking a single long utterance
 * after about 15 seconds; the offsets let word highlighting find its place in the text.
 */
export function speechChunkRanges(text, limit = CHUNK_LIMIT) {
    const source = String(text || '');
    const ranges = [];
    const pushRange = (start, end) => {
        while (start < end && /\s/.test(source[start])) start++;
        while (end > start && /\s/.test(source[end - 1])) end--;
        if (end > start) ranges.push({ start, end });
    };
    let current = null;
    for (const match of source.matchAll(SENTENCE)) {
        const sentenceStart = match.index;
        const sentenceEnd = match.index + match[0].length;
        if (current && sentenceEnd - current.start <= limit) { current.end = sentenceEnd; continue; }
        if (current) pushRange(current.start, current.end);
        let start = sentenceStart;
        // One very long sentence: break it at spaces.
        while (sentenceEnd - start > limit) {
            const cut = source.lastIndexOf(' ', start + limit);
            const at = cut > start ? cut : start + limit;
            pushRange(start, at);
            start = at;
        }
        current = { start, end: sentenceEnd };
    }
    if (current) pushRange(current.start, current.end);
    return ranges;
}

/** The text of each chunk (see speechChunkRanges). */
export function speechChunks(text, limit = CHUNK_LIMIT) {
    const source = String(text || '').replace(/\s+/g, ' ');
    return speechChunkRanges(source, limit).map(({ start, end }) => source.slice(start, end));
}

/**
 * The word starting at `index` (where a speech "word" boundary event points): {start, end}.
 * Chinese and Japanese have no spaces, so words are found with Intl.Segmenter for the page
 * language when the browser has it; otherwise a run of letters is one word.
 */
export function wordAt(text, index, lang = 'en') {
    const rest = String(text).slice(index);
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        const [first] = new Intl.Segmenter(lang, { granularity: 'word' }).segment(rest.slice(0, 80));
        if (first && first.isWordLike) return { start: index, end: index + first.segment.length };
    }
    const word = rest.match(/^[\p{L}\p{M}\p{N}'’-]+/u) || rest.match(/^\S+/);
    return { start: index, end: index + (word ? word[0].length : 0) };
}

/**
 * Join pieces of page text ({text, block}) into what gets spoken, remembering where each
 * spoken character came from so the word being read can be highlighted on the page.
 * Whitespace collapses to single spaces; a new block (heading, paragraph, button) ends the
 * previous one as a sentence, so it is read with a pause instead of running on.
 * positions[i] is {piece, offset} for page characters and null for added punctuation.
 */
export function composeReading(pieces, stop = '.') {
    let text = '';
    const positions = [];
    const add = (char, position) => { text += char; positions.push(position); };
    const trimEnd = () => { while (text.endsWith(' ')) { text = text.slice(0, -1); positions.pop(); } };
    let lastBlock;
    pieces.forEach((piece, index) => {
        if (text && piece.block !== lastBlock) {
            trimEnd();
            if (!ENDS_SENTENCE.test(text)) add(stop, null);
            add(' ', null);
        }
        lastBlock = piece.block;
        for (let offset = 0; offset < piece.text.length; offset++) {
            const char = piece.text[offset];
            if (/\s/.test(char)) {
                if (text && !text.endsWith(' ')) add(' ', { piece: index, offset });
            } else {
                add(char, { piece: index, offset });
            }
        }
    });
    trimEnd();
    return { text, positions };
}

/** The voice to use: the saved one if this device has it, else null (browser default). */
export function pickVoice(voices, savedName) {
    if (!savedName || !Array.isArray(voices)) return null;
    return voices.find(voice => voice.name === savedName) || null;
}

/**
 * Turn page text into something that reads with natural pauses: each line (a heading,
 * a button label, a list item) ends a sentence instead of running into the next one.
 */
export function speakableText(text, stop = '.') {
    return String(text || '')
        .split(/\n+/)
        .map(line => line.replace(/\s+/g, ' ').replace(/\s*[·|•]\s*/g, ', ').trim())
        .filter(Boolean)
        .map(line => (ENDS_SENTENCE.test(line) ? line : `${line}${stop}`))
        .join(' ');
}

// Robotic or novelty voices shipped with macOS and others; never picked automatically.
const ROBOTIC_VOICES = /\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;
// Words in the names of the higher-quality voices browsers offer.
const NATURAL_HINTS = [
    [/natural|neural/i, 6],   // Microsoft Edge "Online (Natural)" voices
    [/premium/i, 5],          // Apple downloadable voices
    [/enhanced|siri/i, 4],
    [/online/i, 3],
];
// The region read when a page language has none (Shoreline serves San Diego).
const DEFAULT_REGIONS = { en: 'US', es: 'US', zh: 'CN', pt: 'BR', fr: 'FR', de: 'DE', ko: 'KR', ja: 'JP', hi: 'IN', te: 'IN' };

/**
 * The full locale to read a page language in: the region the browser asks for when it is
 * the same language (en-GB readers keep a British voice), else the usual region.
 */
export function speechLocale(pageLang, browserLanguages = []) {
    const lang = normalizeTag(pageLang || 'en');
    if (lang.includes('-')) return lang;
    const asked = browserLanguages.map(normalizeTag).find(tag => tag.split('-')[0] === lang && tag.includes('-'));
    if (asked) return asked;
    return DEFAULT_REGIONS[lang] ? `${lang}-${DEFAULT_REGIONS[lang].toLowerCase()}` : lang;
}

function normalizeTag(tag) {
    return String(tag || '').replace(/_/g, '-').toLowerCase();
}

/** 2 = same language and region, 1 = same language, 0 = different language. */
export function languageMatch(voiceLang, pageLang) {
    const voice = normalizeTag(voiceLang);
    const page = normalizeTag(pageLang || 'en');
    if (!voice) return 0;
    if (voice === page) return 2;
    return voice.split('-')[0] === page.split('-')[0] ? 1 : 0;
}

/** How natural a voice should sound for this language; null when it can't speak it. */
export function voiceScore(voice, pageLang) {
    const match = languageMatch(voice.lang, pageLang);
    if (!match) return null;
    let score = match * 10;
    NATURAL_HINTS.forEach(([pattern, points]) => { if (pattern.test(voice.name)) score += points; });
    if (ROBOTIC_VOICES.test(voice.name)) score -= 20;
    // Voices on the device report each word (so the highlight follows along) and keep
    // playing; Chrome's online "Google" voices report no words, sometimes stay silent, and
    // the British one was being picked for US pages.
    if (voice.localService !== false) score += 3;
    if (voice.default) score += 1;
    return score;
}

/** Voices that can read this language, most natural first. */
export function rankVoices(voices, pageLang) {
    return (Array.isArray(voices) ? voices : [])
        .map(voice => ({ voice, score: voiceScore(voice, pageLang) }))
        .filter(item => item.score !== null)
        .sort((a, b) => b.score - a.score || a.voice.name.localeCompare(b.voice.name))
        .map(item => item.voice);
}

// Languages many devices have no voice for, read by a related language's voice instead
// (in the order to try). Persian uses Arabic, which shares its script. Telugu voices can't
// stand in for Hindi: macOS's Geeta is silent on Devanagari text.
const STAND_IN_LANGUAGES = { fa: ['fa', 'ar'] };

/** The languages whose voices can read a page language, best first. */
export function voiceLanguages(pageLang) {
    const base = normalizeTag(pageLang || 'en').split('-')[0];
    return STAND_IN_LANGUAGES[base] || [pageLang];
}

/** Every voice that can read this page language, best first (stand-in languages after). */
export function voicesForPage(voices, pageLang) {
    return voiceLanguages(pageLang).flatMap(lang => rankVoices(voices, lang));
}

/**
 * The voice for this page language: the person's chosen voice while it can read that
 * language, otherwise the most natural one available. null = let the browser choose.
 */
export function chooseVoice(voices, savedName, pageLang) {
    const candidates = voicesForPage(voices, pageLang);
    const saved = pickVoice(voices, savedName);
    if (saved && candidates.includes(saved)) return saved;
    return candidates[0] || null;
}
