---
---
// Section pages (_includes/shoreline/page.html): wires each "pick one" chooser (OCS tabs)
// and, on Get Help, the live Compass Station open/closed pill.

import { mountTabs } from '{{ site.baseurl }}/assets/js/shoreline/tabs.js';
import { stationStatus } from '{{ site.baseurl }}/assets/js/shoreline/home-hub.js';

function mountLiveStatus() {
    const pill = document.getElementById('stationStatus');
    const hoursEl = document.getElementById('compassHours');
    if (!pill || !hoursEl) return;
    const hours = JSON.parse(hoursEl.textContent);
    const render = () => {
        const status = stationStatus(hours);
        pill.textContent = `The Compass Station: ${status.headline.charAt(0).toLowerCase()}${status.headline.slice(1)}`;
        pill.dataset.state = status.open ? 'open' : 'closed';
    };
    render();
    setInterval(render, 60000);
}

export function mountSectionPage() {
    document.querySelectorAll('[data-chooser]').forEach(chooser => mountTabs(chooser));
    mountLiveStatus();
}
