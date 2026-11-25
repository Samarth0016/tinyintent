type E = Record<string, any>;

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function hm(time: string): [number, number] {
  const [h, m] = time.split(':').map(Number);
  return [h, m];
}

/** Resolve reminder entities (date/time/after_seconds) into an absolute start time. */
export function reminderStart(e: E, now = new Date()): { begin: Date; allDay: boolean } {
  if (e.after_seconds) return { begin: new Date(now.getTime() + e.after_seconds * 1000), allDay: false };
  const d = new Date(now);
  const date = String(e.date ?? '').toLowerCase().trim();
  if (date === 'tomorrow') d.setDate(d.getDate() + 1);
  else if (WEEKDAYS.includes(date)) {
    const diff = (WEEKDAYS.indexOf(date) - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + diff);
  } else if (/^\d{1,2}-\d{1,2}$/.test(date)) {
    const [mo, day] = date.split('-').map(Number);
    d.setMonth(mo - 1, day);
    if (d < now) d.setFullYear(d.getFullYear() + 1);
  }
  if (e.time) {
    const [h, m] = hm(e.time);
    d.setHours(h, m, 0, 0);
    if (!date && d < now) d.setDate(d.getDate() + 1);
    return { begin: d, allDay: false };
  }
  if (date) {
    d.setHours(9, 0, 0, 0);
    return { begin: d, allDay: true };
  }
  return { begin: new Date(now.getTime() + 60 * 60 * 1000), allDay: false };
}
