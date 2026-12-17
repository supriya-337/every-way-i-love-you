const DAY_MS = 86400000;

function pad(value) {
  return String(Math.max(0, value)).padStart(2, "0");
}

/**
 * Calendar parts of an instant as seen on a fixed-offset clock. India
 * Standard Time has no daylight saving, so a fixed +05:30 shift is exact.
 */
export function clockParts(date, utcOffsetMinutes = 330) {
  const shifted = new Date(date.getTime() + utcOffsetMinutes * 60000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
    seconds: shifted.getUTCSeconds(),
  };
}

/**
 * Where we stand relative to the anniversary, in IST.
 *
 * - On the day itself (18 December, IST) the mode is "today".
 * - The moment it is 19 December in IST the countdown retargets the next
 *   year's 18 December, measured to midnight at the start of that day.
 *
 * `config` is `{ month, day, startYear, utcOffsetMinutes }` with month 1-12.
 */
export function anniversaryCountdown(now, config) {
  const offset = config.utcOffsetMinutes ?? 330;
  const today = clockParts(now, offset);

  const isTheDay =
    today.month === config.month &&
    today.day === config.day &&
    today.year >= config.startYear;

  if (isTheDay) {
    return {
      mode: "today",
      year: today.year,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const stillAheadThisYear =
    today.month < config.month ||
    (today.month === config.month && today.day < config.day);
  let year = stillAheadThisYear ? today.year : today.year + 1;
  if (year < config.startYear) year = config.startYear;

  // Midnight at the start of 18 December in IST, expressed as a UTC instant.
  const targetUtc =
    Date.UTC(year, config.month - 1, config.day, 0, 0, 0) - offset * 60000;
  const remaining = Math.max(0, targetUtc - now.getTime());

  return {
    mode: "countdown",
    year,
    days: Math.floor(remaining / DAY_MS),
    hours: Math.floor((remaining % DAY_MS) / 3600000),
    minutes: Math.floor((remaining % 3600000) / 60000),
    seconds: Math.floor((remaining % 60000) / 1000),
  };
}

/** e.g. "1 day · 06 : 41 : 09", or "06 : 41 : 09" inside the last day. */
export function formatCountdown(count) {
  const clock = `${pad(count.hours)} : ${pad(count.minutes)} : ${pad(count.seconds)}`;
  if (count.days <= 0) return clock;
  const unit = count.days === 1 ? "day" : "days";
  return `${count.days} ${unit} · ${clock}`;
}

/** Short spoken form for the live region, read once when the card appears. */
export function describeCountdown(count) {
  if (count.mode === "today") return "Today is the day.";
  if (count.days === 0) return "Less than a day to go.";
  const unit = count.days === 1 ? "day" : "days";
  return `${count.days} ${unit} to go.`;
}
