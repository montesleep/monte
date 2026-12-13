const polishTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

function wallTimeAt(epoch) {
  const values = {};
  for (const { type, value } of polishTime.formatToParts(epoch)) {
    if (type !== 'literal') values[type] = Number(value);
  }
  return Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute);
}

function parsePolishTime(input) {
  const match = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/);
  if (!match) return NaN;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  const normalized = new Date(target);
  if (normalized.getUTCMonth() !== month - 1 || normalized.getUTCDate() !== day || hour > 23 || minute > 59) return NaN;
  // Check both offsets around a DST change. A repeated hour uses the earlier instant.
  const offsets = [-86400000, 86400000].map(delta => wallTimeAt(target + delta) - target - delta);
  const candidates = offsets.map(offset => target - offset).filter(epoch => wallTimeAt(epoch) === target);
  return candidates.length ? Math.min(...candidates) : NaN;
}

const timers = new Map();
const previewEnd = Date.now() + (2 * 86400 + 23 * 3600 + 59 * 60 + 59) * 1000;
let tickId;

function updateTimers() {
  const now = Date.now();
  let ticking = false;
  for (const [element, timer] of timers) {
    if (!element.isConnected) {
      timers.delete(element);
      continue;
    }
    const beforeStart = now < timer.start;
    const seconds = Math.max(0, Math.ceil((timer.end - Math.max(now, timer.start)) / 1000));
    const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
    timer.units.forEach((unit, index) => {
      const value = String(values[index]).padStart(2, '0');
      if (unit.textContent !== value) unit.textContent = value;
    });
    element.hidden = beforeStart || seconds === 0;
    ticking ||= seconds > 0;
  }
  if (!ticking && tickId) {
    clearInterval(tickId);
    tickId = undefined;
  }
}

function registerTimers(root = document) {
  root.querySelectorAll('[data-paper-timer]').forEach(element => {
    if (timers.has(element)) return;
    const configuredEnd = element.dataset.end;
    const end = configuredEnd ? parsePolishTime(configuredEnd) : element.hasAttribute('data-preview') ? previewEnd : NaN;
    const start = element.dataset.start ? parsePolishTime(element.dataset.start) : -Infinity;
    if (!Number.isFinite(end) || Number.isNaN(start) || end <= start) return;
    timers.set(element, { start, end, units: [...element.querySelectorAll('[data-unit]')] });
  });
  if (timers.size && !tickId) tickId = setInterval(updateTimers, 250);
  updateTimers();
}

registerTimers();
document.addEventListener('shopify:section:load', event => registerTimers(event.target));
document.addEventListener('visibilitychange', updateTimers);
