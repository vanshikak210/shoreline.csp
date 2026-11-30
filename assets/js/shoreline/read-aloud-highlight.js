// Follow-along highlighting for read aloud: the sentence being read gets a soft highlight
// and the word being spoken a strong one, using the CSS Custom Highlight API, so the page's
// text is never rewritten (Google Translate and the listen buttons keep working).
// Word positions come from the voice's "boundary" events; voices that don't send them
// (Chrome's network "Google" voices) still get the sentence highlight.

import { composeReading } from './read-aloud-model.js';

// Never read these: form controls (a <select> would read every option), our own buttons,
// decorative or hidden content, and the site header and footer.
const SKIP = 'script, style, noscript, select, option, textarea, input, .sl-listen, '
    + '#shorelineReadAloud, .sl-lang-fab, [aria-hidden="true"], .sl-header, .sl-footer';
// Elements that end a sentence when reading moves past them (so they're read with a pause).
const BLOCK = 'p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, label, summary, button, '
    + 'a.ocs__btn, figcaption, blockquote, .ocs__grid-cell, .ocs__card, section, div';

export const SENTENCE_HIGHLIGHT = 'sl-reading-sentence';
export const WORD_HIGHLIGHT = 'sl-reading-word';

const highlightSupported = () => typeof CSS !== 'undefined' && Boolean(CSS.highlights) && typeof Highlight !== 'undefined';

/**
 * The text to speak from `roots` (optionally only the part inside `range`, a selection),
 * plus the text nodes it came from so spoken positions map back onto the page.
 * `stop` is the full stop added after headings (sentenceStop for the page language).
 */
export function collectReading(roots, range = null, stop = '.') {
    const pieces = [];
    const nodes = [];
    roots.forEach(root => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                const parent = node.parentElement;
                if (!parent || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
                if (parent.closest(SKIP) || parent.getClientRects().length === 0) return NodeFilter.FILTER_REJECT;
                if (range && !range.intersectsNode(node)) return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
            },
        });
        while (walker.nextNode()) {
            const node = walker.currentNode;
            let start = 0;
            let end = node.nodeValue.length;
            if (range && node === range.startContainer) start = range.startOffset;
            if (range && node === range.endContainer) end = range.endOffset;
            // Pad the skipped start with spaces so piece offsets equal node offsets.
            pieces.push({ text: ' '.repeat(start) + node.nodeValue.slice(start, end), block: node.parentElement.closest(BLOCK) });
            nodes.push(node);
        }
    });
    return { ...composeReading(pieces, stop), nodes };
}

/** The page Range for spoken characters [start, end), or null if they aren't on the page. */
export function pageRange(reading, start, end) {
    let first = start;
    while (first < end && !reading.positions[first]) first++;
    let last = end - 1;
    while (last >= first && !reading.positions[last]) last--;
    if (first > last) return null;
    const from = reading.positions[first];
    const to = reading.positions[last];
    const range = document.createRange();
    try {
        range.setStart(reading.nodes[from.piece], from.offset);
        range.setEnd(reading.nodes[to.piece], to.offset + 1);
    } catch (_) {
        return null;  // the text changed since reading started (e.g. the page was re-translated)
    }
    return range;
}

/** Show (or with null, remove) one of the reading highlights. */
export function showHighlight(name, range) {
    if (!highlightSupported()) return;
    if (range) CSS.highlights.set(name, new Highlight(range));
    else CSS.highlights.delete(name);
}

export function clearHighlights() {
    showHighlight(SENTENCE_HIGHLIGHT, null);
    showHighlight(WORD_HIGHLIGHT, null);
}

/** Scroll so the sentence being read stays on screen (instantly when motion is reduced). */
export function keepInView(range) {
    const rect = range.getBoundingClientRect();
    if (rect.top >= 90 && rect.bottom <= window.innerHeight - 40) return;
    const reduce = document.documentElement.getAttribute('data-sl-motion') === 'reduce'
        || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: rect.top - window.innerHeight / 3, behavior: reduce ? 'auto' : 'smooth' });
}
