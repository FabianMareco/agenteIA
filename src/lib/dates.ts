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
