---
microblog: true
toc: false
layout: post
title: Shoreline Community Services, Volunteer Page
permalink: /capstone/shoreline-volunteer/
---
{% assign shoreline_data = site.data.shoreline_volunteer %}
<!-- markdownlint-disable MD033 -->
<style>
.shoreline-capstone-card .ocs__grid-cell:not(.ocs__grid-cell--header) {
    text-align: center;
    font-size: 0.82rem;
    line-height: 1.4;
}
.shoreline-capstone-card .ocs__grid-cell:not(.ocs__grid-cell--header) strong {
    font-size: 1rem;
}
/* Main project card on the kanban board (shoreline.csp issue #54, the Volunteer Hub):
   first in its column, bold, with a sun-yellow frame and a "Main project" tag. */
.shoreline-capstone-card .ocs__kanban-column > div:first-child { order: -2; }
.shoreline-capstone-card .ocs__kanban-item[href$="/shoreline.csp/issues/54"] {
    order: -1;
    border: 3px solid #fcb900;
    background: rgba(252, 185, 0, 0.14);
    box-shadow: 0 6px 18px rgba(252, 185, 0, 0.25);
}
.shoreline-capstone-card .ocs__kanban-item[href$="/shoreline.csp/issues/54"]::before {
    content: "Main project";
    justify-self: start;
    padding: 2px 10px;
    border-radius: 999px;
    background: #fcb900;
    color: #1c244b;
    font-size: 0.75rem;
    font-weight: 800;
}
.shoreline-capstone-card .ocs__kanban-item[href$="/shoreline.csp/issues/54"] .ocs__kanban-name {
    font-size: 1.15em;
    font-weight: 800;
}
</style>

<div class="shoreline-capstone-card" markdown="1">

> Shoreline Community Services has strong programs and a clear mission, but the volunteer page undersells them. There is opportunity to guide volunteers with real scheduling, real forms, and a clearer picture of where help is needed most.

## Shoreline Community Services, Volunteer Page 2026-27

<a class="ocs__btn large" href="https://github.com/vanshikak210/shorelineproject.git">
    Github Repository
</a>

{% include shoreline/kit-infograph.html %}

---

<div class="ocs__grid ocs__grid--card cols-3">
    <div class="ocs__grid-cell ocs__grid-cell--header">How We Are Going to Change the Website</div>
    <div class="ocs__grid-cell ocs__grid-cell--accent">
        <strong>Homelessness Hotspot</strong>
        <p>Selecting the "volunteer" option shows a homelessness hotspot map highlighting the most concentrated homeless areas and the places most in need of volunteers, directing them to greater need instead of random centers and automating the process instead of a human contacting each volunteer.</p>
    </div>
    <div class="ocs__grid-cell">
        <strong>Volunteer Shift Calendar</strong>
        <p>Volunteers can see which shift slots are already taken instead of being contacted by a team member, and fewer available spots create urgency that encourages more people to sign up.</p>
    </div>
    <div class="ocs__grid-cell ocs__grid-cell--accent">
        <strong>Donations Page</strong>
        <p>Currently, the only way to donate is through an Instagram link in their bio. Adding a donation page makes it easier to contribute, with amounts tied to impact like "$50 = 1 meal + supplies" and "$200 = 1 night hotel stay," so donors see exactly what their money does and want to give more.</p>
    </div>
    <div class="ocs__grid-cell">
        <strong>Needs Right Now Page</strong>
        <p>Money doesn't have to be the only thing people donate. A "needs right now" page opens up more ways to give, since most people can afford to donate items like toys, old clothes, or food, showing exactly what nearby shelters need most and guiding donors on how to give it.</p>
    </div>
    <div class="ocs__grid-cell ocs__grid-cell--accent">
        <strong>Service Navigation</strong>
        <p>A homeless person visiting the website can click a "Need Help?" button to get detailed directions to the nearest shelter and its facilities, plus the outreach team's contact information for extra support.</p>
    </div>
    <div class="ocs__grid-cell">
        <strong>Dashboard (Impact Made)</strong>
        <p>A dashboard shows stats on impact made over a selectable time interval (last 30 days, last week, etc.), with a graph of how many people have been helped over the past year, showing real impact instead of just listing programs.</p>
    </div>
</div>

*Homelessness Hotspot and Volunteer Shift Calendar can go together to create one combined idea.*

*Donations Page and Needs Right Now Page can go together to create one combined idea (Needs Right Now can be a part of the donations page).*

---

## Project Kanban Board

Follow our team's actual issues, assignments, and progress on GitHub.

<!-- Partner meeting card: every other Wednesday, 1:45-2:15 PM Pacific, counted from Nov 18, 2026.
     Same rhythm as shoreline.csp/.github/workflows/partner-meeting.yml, which opens each agenda issue. -->
<section class="ocs__card sl-meet" aria-labelledby="slMeetTitle">
    <div class="ocs__card-header">
        <h3 class="ocs__section-title" id="slMeetTitle">Partner Meeting</h3>
        <strong class="ocs__badge">Mandatory</strong>
    </div>
    <p class="sl-meet__when">
        <span class="sl-meet__date" id="slMeetDate">Every other Wednesday</span>
        <span class="sl-meet__time">1:45 - 2:15 PM Pacific · with our Shoreline partners</span>
    </p>
    <p><span class="ocs__status-pill" id="slMeetCountdown" hidden></span></p>
    <div class="ocs__links">
        <a class="ocs__btn medium accent fill" id="slMeetAgenda" href="https://github.com/vanshikak210/shoreline.csp/issues?q=is%3Aissue+label%3Ameeting" target="_blank" rel="noopener noreferrer">Open the agenda</a>
        <button type="button" class="ocs__btn medium accent" id="slMeetCalendar">Add to my calendar</button>
    </div>
    <div class="sl-meet__rules">
        <strong>Before every meeting</strong>
        <ul>
            <li>Move your cards on the board and close what's done</li>
            <li>Bring one question for Shoreline</li>
            <li>After: add notes to the agenda issue, then close it</li>
        </ul>
    </div>
    <p class="sl-meet__next"><strong>Coming up:</strong> <span id="slMeetUpcoming"></span></p>
</section>

<style>
.sl-meet { max-width: 720px; margin: 1.5rem auto; }
.sl-meet .ocs__card-header { align-items: center; }
.sl-meet__when { display: flex; flex-direction: column; gap: 0.25rem; margin: 0.5rem 0; }
.sl-meet__date { font-size: clamp(1.5rem, 4vw, 2.1rem); font-weight: 700; line-height: 1.2; }
.sl-meet__time { opacity: 0.85; }
.sl-meet__rules { margin-top: 1rem; }
.sl-meet__rules ul { margin: 0.35rem 0 0 1.2rem; }
.sl-meet__next { margin-top: 0.75rem; font-size: 0.95rem; }
.sl-meet .ocs__status-pill.sl-meet--now { font-weight: 700; }
</style>

<script>
(function () {
    var ZONE = 'America/Los_Angeles';
    var FIRST = [2026, 11, 18];          // first meeting (year, month, day), a Wednesday
    var START = [13, 45], END = [14, 15];  // Pacific time
    var REPO = 'vanshikak210/shoreline.csp';
    // The UTC instant of a Pacific wall-clock time (handles daylight saving).
    function pacific(y, m, d, h, min) {
        var guess = Date.UTC(y, m - 1, d, h, min);
        var parts = {};
        new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
            .formatToParts(new Date(guess)).forEach(function (p) { parts[p.type] = Number(p.value); });
        var shown = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
        return new Date(guess + (guess - shown));
    }
    function meeting(i) {  // the i-th meeting (0 = Nov 18, 2026)
        var day = new Date(Date.UTC(FIRST[0], FIRST[1] - 1, FIRST[2] + 14 * i));
        var y = day.getUTCFullYear(), m = day.getUTCMonth() + 1, d = day.getUTCDate();
        return { y: y, m: m, d: d, start: pacific(y, m, d, START[0], START[1]), end: pacific(y, m, d, END[0], END[1]) };
    }
    var fmt = function (date, opts) { return date.toLocaleDateString('en-US', Object.assign({ timeZone: ZONE }, opts)); };
    var now = new Date(), i = 0;
    while (meeting(i).end < now) i++;
    var next = meeting(i);
    var $ = function (id) { return document.getElementById(id); };
    if (!$('slMeetDate')) return;
    $('slMeetDate').textContent = fmt(next.start, { weekday: 'long', month: 'long', day: 'numeric' });
    var pill = $('slMeetCountdown'), mins = Math.round((next.start - now) / 60000);
    var today = fmt(now, { year: 'numeric', month: 'numeric', day: 'numeric' }) === fmt(next.start, { year: 'numeric', month: 'numeric', day: 'numeric' });
    if (now >= next.start) { pill.textContent = 'Happening now'; pill.classList.add('sl-meet--now'); }
    else if (today) pill.textContent = mins < 60 ? 'Today, starts in ' + mins + ' min' : 'Today at 1:45 PM';
    else {
        // Calendar days in Pacific time, so Monday morning -> Wednesday is "In 2 days".
        var dayOf = function (date) { var p = fmt(date, { year: 'numeric', month: 'numeric', day: 'numeric' }).split('/'); return Date.UTC(+p[2], p[0] - 1, +p[1]); };
        var days = Math.round((dayOf(next.start) - dayOf(now)) / 86400000);
        pill.textContent = days === 1 ? 'Tomorrow' : 'In ' + days + ' days';
    }
    pill.hidden = false;
    var upcoming = [];
    for (var k = 1; k <= 4; k++) upcoming.push(fmt(meeting(i + k).start, { month: 'short', day: 'numeric' }));
    $('slMeetUpcoming').textContent = upcoming.join(' · ');
    // The agenda: the open issue labeled "meeting" for this date, else the newest one.
    fetch('https://api.github.com/repos/' + REPO + '/issues?labels=meeting&state=open&per_page=20')
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (issues) {
            var dayName = fmt(next.start, { month: 'long', day: 'numeric' });
            var match = issues.filter(function (x) { return x.title.indexOf(dayName) !== -1; })[0]
                || issues.filter(function (x) { return /partner meeting:/i.test(x.title); })[0];
            if (match) $('slMeetAgenda').href = match.html_url;
        })
        .catch(function () { /* keep the label search link */ });
    // A repeating calendar event (every other Wednesday) for Google, Apple or Outlook calendars.
    $('slMeetCalendar').addEventListener('click', function () {
        var pad = function (n) { return String(n).padStart(2, '0'); };
        var day = FIRST[0] + pad(FIRST[1]) + pad(FIRST[2]);
        var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
        var ics = [
            'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Shoreline Connect//Partner meeting//EN', 'BEGIN:VEVENT',
            'UID:shoreline-partner-meeting@shoreline.opencodingsociety.com', 'DTSTAMP:' + stamp,
            'DTSTART;TZID=' + ZONE + ':' + day + 'T' + pad(START[0]) + pad(START[1]) + '00',
            'DTEND;TZID=' + ZONE + ':' + day + 'T' + pad(END[0]) + pad(END[1]) + '00',
            'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=WE',
            'SUMMARY:Shoreline partner meeting (mandatory)',
            'DESCRIPTION:Agenda: https://github.com/' + REPO + '/issues?q=label%3Ameeting',
            'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', 'DESCRIPTION:Shoreline partner meeting in 15 minutes', 'END:VALARM',
            'END:VEVENT', 'END:VCALENDAR'
        ].join('\r\n');
        var link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
        link.download = 'shoreline-partner-meeting.ics';
        document.body.appendChild(link); link.click(); link.remove();
    });
})();
</script>

{% if shoreline_data.Board %}
{% include ocs_kanban_board.html url=shoreline_data.Board.url filter=shoreline_data.Board.filter title=shoreline_data.Board.title %}
{% endif %}

<a class="ocs__btn small pill" href="{{ shoreline_data.Board.project_url | escape }}" target="_blank" rel="noopener noreferrer">Open personal GitHub Project ↗</a>

---

<div class="ocs__grid ocs__grid--card cols-2">
    <div class="ocs__grid-cell ocs__grid-cell--header">Teammates/Collaborators</div>
    <div class="ocs__grid-cell ocs__grid-cell--accent">
        <strong>Nitya Hamsini Kasse</strong>
        <p>Technologist/Developer</p>
        <a class="ocs__btn alert-green iridescent fill small" href="https://github.com/nkasse12">
            GitHub
        </a>
    </div>
    <div class="ocs__grid-cell ocs__grid-cell--accent">
        <strong>Vanshika Keswani</strong>
        <p>Technologist/Developer</p>
        <a class="ocs__btn alert-green iridescent fill small" href="https://github.com/vanshikak210">
            GitHub
        </a>
    </div>
</div>

</div>
<!-- markdownlint-enable MD033 -->
