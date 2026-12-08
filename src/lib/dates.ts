// Utilidades de fechas en formato YYYY-MM-DD (sin horas, para evitar líos de zona horaria).

export const DEFAULT_TIME_ZONE = "America/Argentina/Buenos_Aires";

/** Fecha de hoy (YYYY-MM-DD) en la zona horaria dada. */
export function todayIso(timeZone = DEFAULT_TIME_ZONE, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function toUtc(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(date: string, days: number): string {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Días entre dos fechas (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / 86_400_000);
}

/** Lunes de la semana de la fecha (sirve como clave de semana). */
export function weekStart(date: string): string {
  const d = toUtc(date);
  const offset = (d.getUTCDay() + 6) % 7;
  return addDays(date, -offset);
}

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toUtc(value).getTime()) && toUtc(value).toISOString().startsWith(value);
}

/** Offset en minutos de una zona horaria en un instante (ej.: Buenos Aires → -180). */
function zoneOffsetMinutes(timeZone: string, at: Date): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** "2027-01-05T10:30" en hora local de la zona → Date (instante real). */
export function zonedToDate(local: string, timeZone = DEFAULT_TIME_ZONE): Date {
  const match = local.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) throw new Error("Fecha y hora inválidas");
  const [, y, mo, d, h, mi] = match.map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const offset = zoneOffsetMinutes(timeZone, new Date(guess));
  return new Date(guess - offset * 60_000);
}

/** Date → "2027-01-05T10:30" en hora local de la zona (para inputs datetime-local). */
export function dateToZoned(date: Date, timeZone = DEFAULT_TIME_ZONE): string {
  const shifted = new Date(date.getTime() + zoneOffsetMinutes(timeZone, date) * 60_000);
  return shifted.toISOString().slice(0, 16);
}
