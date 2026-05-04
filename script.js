'use strict';

// ── Configuration ────────────────────────────────────────────────────────────

const VISITORS     = ['Ashlee', 'Hailey', 'Nisha', 'Amish'];
const STORAGE_KEY  = 'nan-hospital-visits-v1';
const START_DATE   = new Date(2026, 4, 11); // 11 May 2026  (month is 0-indexed)
const END_DATE     = new Date(2026, 4, 27); // 27 May 2026

const DAY_NAMES   = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// ── Date helpers ─────────────────────────────────────────────────────────────

/** Returns a YYYY-MM-DD key for any Date object (local time). */
function dateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

/** Builds the full list of tracked dates between START_DATE and END_DATE. */
function buildDateList() {
    const list = [];
    const cursor = new Date(START_DATE);
    while (cursor <= END_DATE) {
        list.push({
            key:   dateKey(cursor),
            label: `${DAY_NAMES[cursor.getDay()]} ${cursor.getDate()} ${MONTH_NAMES[cursor.getMonth()]}`,
        });
        cursor.setDate(cursor.getDate() + 1);
    }
    return list;
}

const DATE_LIST = buildDateList();
const TRACKED_KEYS = new Set(DATE_LIST.map(d => d.key));

function todayKey() { return dateKey(new Date()); }

// ── Persistence ──────────────────────────────────────────────────────────────

function load() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch { return {}; }
}

function save(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ── Rendering ────────────────────────────────────────────────────────────────

function render() {
    const data     = load();
    const today    = todayKey();
    const isInRange = TRACKED_KEYS.has(today);
    const container = document.getElementById('dates-container');

    container.innerHTML = '';

    DATE_LIST.forEach(({ key, label }) => {
        const dayData   = data[key] || {};
        const visiting  = VISITORS.filter(name => dayData[name]);
        const hasVisitors = visiting.length > 0;
        const isToday   = key === today;

        // Build class list for the card
        const classes = ['date-card'];
        if (hasVisitors) classes.push('has-visitors');
        if (isToday)     classes.push('is-today');

        // Visitor rows HTML
        const visitorRowsHTML = VISITORS.map(name => {
            const checked = dayData[name] ? 'checked' : '';
            const rowClass = dayData[name] ? 'visitor-row checked' : 'visitor-row';
            return `
                <label class="${rowClass}">
                    <input type="checkbox"
                           data-date="${key}"
                           data-name="${name}"
                           ${checked}
                           aria-label="${name} visiting on ${label}">
                    <span class="visitor-name">${name}</span>
                </label>`;
        }).join('');

        // Badges
        const todayBadge = isToday
            ? '<span class="badge badge-today">Today</span>'
            : '';
        const countBadge = hasVisitors
            ? `<span class="badge badge-count">✓ ${visiting.length}</span>`
            : '';

        const card = document.createElement('div');
        card.className = classes.join(' ');
        card.dataset.date = key;
        card.innerHTML = `
            <div class="date-header">
                <span class="date-label">${label}</span>
                <div class="badges">${todayBadge}${countBadge}</div>
            </div>
            <div class="visitors-grid">${visitorRowsHTML}</div>`;

        container.appendChild(card);

        // Scroll today's card into view after first paint
        if (isToday) {
            requestAnimationFrame(() => card.scrollIntoView({ behavior: 'smooth', block: 'center' }));
        }
    });

    renderTodaySummary(data, today, isInRange);
}

function renderTodaySummary(data, today, isInRange) {
    const summaryEl = document.getElementById('today-summary');
    const textEl    = document.getElementById('today-text');

    if (!isInRange) {
        summaryEl.classList.add('hidden');
        return;
    }

    summaryEl.classList.remove('hidden');

    const visiting = VISITORS.filter(name => (data[today] || {})[name]);

    if (visiting.length === 0) {
        textEl.textContent = 'No visitors selected yet for today';
    } else if (visiting.length === 1) {
        textEl.textContent = `${visiting[0]} is visiting Nan today 💛`;
    } else {
        const last   = visiting[visiting.length - 1];
        const others = visiting.slice(0, -1);
        textEl.textContent = `${others.join(', ')} & ${last} are visiting Nan today 💛`;
    }
}

// ── Checkbox interaction ─────────────────────────────────────────────────────

// Event delegation — one listener on the container handles all checkboxes
document.getElementById('dates-container').addEventListener('change', (e) => {
    const checkbox = e.target.closest('input[type="checkbox"]');
    if (!checkbox) return;

    const { date, name } = checkbox.dataset;
    const data = load();
    if (!data[date]) data[date] = {};
    data[date][name] = checkbox.checked;
    save(data);
    render();
});

// ── Toast helper ─────────────────────────────────────────────────────────────

let toastTimer = null;

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

// ── Copy schedule ────────────────────────────────────────────────────────────

function buildSummaryText() {
    const data = load();
    const lines = ["Nan's Hospital Visit Schedule", '─'.repeat(32)];

    DATE_LIST.forEach(({ key, label }) => {
        const visiting = VISITORS.filter(name => (data[key] || {})[name]);
        lines.push(`${label}: ${visiting.length > 0 ? visiting.join(', ') : '—'}`);
    });

    return lines.join('\n');
}

document.getElementById('copy-btn').addEventListener('click', () => {
    const text = buildSummaryText();

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
            .then(() => showToast('Schedule copied to clipboard!'))
            .catch(() => fallbackCopy(text));
    } else {
        fallbackCopy(text);
    }
});

function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
        document.execCommand('copy');
        showToast('Schedule copied!');
    } catch {
        showToast('Could not copy — try manually.');
    }
    document.body.removeChild(ta);
}

// ── Reset all ────────────────────────────────────────────────────────────────

document.getElementById('reset-btn').addEventListener('click', () => {
    if (!confirm('Clear all visit selections? This cannot be undone.')) return;
    localStorage.removeItem(STORAGE_KEY);
    render();
    showToast('All selections have been reset.');
});

// ── Boot ─────────────────────────────────────────────────────────────────────

render();
