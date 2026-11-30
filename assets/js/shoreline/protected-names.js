// Keeps names as-is when Google Translate translates a page: the brand "Shoreline" and the
// places people need to find. Every occurrence is wrapped in
// <span translate="no" class="notranslate">, which Google skips. Runs before translation
// starts (preferences-store.js) and watches for text added later. Add new names here.

export const PROTECTED_NAMES = Object.freeze([
    'Shoreline',
    'Compass Station', 'Compass Commons',
    'Central Beach Area', 'San Diego', 'Pacific Beach', 'Mission Beach', 'Ocean Beach',
    'La Jolla', 'Point Loma', 'Chalcedony St',
    'Family Health Centers',
]);

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Longest first, so "San Diego" inside a longer name never splits it; whole words only.
// The spaces around a name go inside its protected span: Google Translate trims the text
// on either side of an untranslated span, which otherwise glues words together
// ("laCentral Beach Areatener").
const NAME_PATTERN = new RegExp(
    `\\s*\\b(?:${[...PROTECTED_NAMES].sort((a, b) => b.length - a.length).map(escapeRegExp).join('|')})\\b\\s*`, 'g');
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'NOSCRIPT']);

/**
 * Split text into plain pieces and name pieces (with their surrounding spaces), e.g.
 * "Shoreline's team in San Diego" -> [{text: 'Shoreline', name: true},
 * {text: "'s team in", name: false}, {text: ' San Diego', name: true}]. Pure, for tests.
 */
export function nameSegments(text) {
    const segments = [];
    let last = 0;
    for (const match of String(text).matchAll(NAME_PATTERN)) {
        if (match.index > last) segments.push({ text: text.slice(last, match.index), name: false });
        segments.push({ text: match[0], name: true });
        last = match.index + match[0].length;
    }
    if (last < text.length) segments.push({ text: text.slice(last), name: false });
    return segments;
}

function isProtected(node) {
    const parent = node.parentElement;
    return !parent || SKIP_TAGS.has(parent.tagName) || parent.isContentEditable
        || Boolean(parent.closest('[translate="no"], .notranslate'));
}

function wrapTextNode(node) {
    const segments = nameSegments(node.nodeValue);
    if (!segments.some(segment => segment.name)) return;
    const fragment = document.createDocumentFragment();
    segments.forEach(({ text, name }) => {
        if (!name) { fragment.append(text); return; }
        const span = document.createElement('span');
        span.className = 'notranslate';
        span.setAttribute('translate', 'no');
        span.textContent = text;
        fragment.append(span);
    });
    node.replaceWith(fragment);
}

function mayContainName(text) {
    NAME_PATTERN.lastIndex = 0;
    return NAME_PATTERN.test(text);
}

/** Wrap every not-yet-protected name inside `root`. Safe to call again. */
export function protectNames(root = document.body) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) {
        if (!isProtected(root)) wrapTextNode(root);
        return;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: node => (mayContainName(node.nodeValue) && !isProtected(node)
            ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(wrapTextNode);
}

let observer = null;

/** Protect the page now and any content added later (profile, analytics, chat, etc.). */
export function keepNamesUntranslated() {
    protectNames(document.body);
    if (observer || typeof MutationObserver === 'undefined') return;
    observer = new MutationObserver(mutations => {
        mutations.forEach(mutation => mutation.addedNodes.forEach(node => protectNames(node)));
    });
    observer.observe(document.body, { childList: true, subtree: true });
}
