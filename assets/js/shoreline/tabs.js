// Accessible OCS tabs for Shoreline pages: the active ocs__tabs-btn carries
// active / text-blue-500 / border-blue-500 (what OCS styles), panels are shown with `hidden`.
// Arrow keys, Home and End move between tabs, as the ARIA tabs pattern expects.

/** Wire every [role="tab"] inside `root`; each tab's aria-controls names its panel. */
export function mountTabs(root, { onSelect } = {}) {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    if (!tabs.length) return;
    const select = (tab, focus = false) => {
        tabs.forEach(t => {
            const on = t === tab;
            t.classList.toggle('active', on);
            t.classList.toggle('text-blue-500', on);
            t.classList.toggle('border-blue-500', on);
            t.setAttribute('aria-selected', String(on));
            t.tabIndex = on ? 0 : -1;
            document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
        });
        if (focus) tab.focus();
        if (onSelect) onSelect(tab);
    };
    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => select(tab));
        tab.addEventListener('keydown', event => {
            const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
            if (step) {
                event.preventDefault();
                select(tabs[(i + step + tabs.length) % tabs.length], true);
            } else if (event.key === 'Home' || event.key === 'End') {
                event.preventDefault();
                select(tabs[event.key === 'Home' ? 0 : tabs.length - 1], true);
            }
        });
    });
}
