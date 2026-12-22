// The practicum calendar is independent of the browser's time zone.
export function practicumInstant(day: string, time = "00:00") {
  return new Date(day + "T" + time + "+05:00").toISOString();
}

export function practicumTime(instant: string) {
  const local = new Date(Date.parse(instant) + 5 * 3600000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

export function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
