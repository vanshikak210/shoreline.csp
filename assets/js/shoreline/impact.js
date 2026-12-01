---
---
// Our Impact (/shoreline/impact): the "A visit to The Compass Station" stepper and the
// program tabs. The highlight cards are native <details>, so they need no script.

import { mountTabs } from '{{ site.baseurl }}/assets/js/shoreline/tabs.js';

function mountVisit() {
    const cards = [...document.querySelectorAll('.sl-visit__card')];
    const dots = [...document.querySelectorAll('.sl-visit__dot')];
    const back = document.getElementById('visitBack');
    const next = document.getElementById('visitNext');
    if (!cards.length || !back || !next) return;
    let current = 0;

    const show = index => {
        current = Math.max(0, Math.min(cards.length - 1, index));
        cards.forEach((card, i) => { card.hidden = i !== current; });
        dots.forEach((dot, i) => {
            dot.classList.toggle('is-current', i === current);
            dot.classList.toggle('is-done', i < current);
            if (i === current) dot.setAttribute('aria-current', 'step');
            else dot.removeAttribute('aria-current');
        });
        // The sun beside the story rises as the morning goes on.
        const sky = document.getElementById('visitSky');
        if (sky) sky.style.setProperty('--progress', String(cards.length > 1 ? current / (cards.length - 1) : 0));
        back.disabled = current === 0;
        next.textContent = current === cards.length - 1 ? 'Start over' : 'Next step';
    };

    back.addEventListener('click', () => show(current - 1));
    next.addEventListener('click', () => show(current === cards.length - 1 ? 0 : current + 1));
    dots.forEach(dot => dot.addEventListener('click', () => show(Number(dot.dataset.step))));
    show(0);
}

export function mountImpactPage() {
    mountVisit();
    const programs = document.querySelector('.sl-programs');
    if (programs) mountTabs(programs);
}
