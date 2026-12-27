/**
 * Utilidades matemáticas y operacionales para el Calendario por Semana Juliana
 * Estándar utilizado en logística de exportación de fruta fresca (SAG / Exportadoras / Navieras).
 */

export interface JulianDayInfo {
  date: Date;
  dateStr: string; // YYYY-MM-DD
  dayName: string; // Lunes, Martes, etc.
  dayNumber: number; // 1..31
  monthName: string; // Enero, Febrero, etc.
  julianDay: number; // 1..365 (o 366)
  julianDayBadge: string; // DJ-255
  julianWeek: number; // 1..52 o 53
  julianWeekBadge: string; // SJ-37
  isToday: boolean;
  year: number;
}

export interface JulianWeekSummary {
  weekNumber: number;
  year: number;
  weekBadge: string; // SJ-37
  startDateStr: string; // YYYY-MM-DD (Lunes)
  endDateStr: string; // YYYY-MM-DD (Domingo)
  startJulianDay: number; // ej. 250
  endJulianDay: number; // ej. 256
  days: JulianDayInfo[];
  seasonLabel: string;
}

const DAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

/**
 * Parsea string YYYY-MM-DD a objeto Date local sin desfase horario
 */
export function parseLocalDate(dateStr: string): Date {
  const parts = dateStr.split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  return new Date(y, m, d, 12, 0, 0);
}

/**
 * Formatea Date a YYYY-MM-DD
 */
export function formatLocalDateToISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Calcula el Día Juliano del año (1 a 365 / 366)
 */
export function getJulianDay(dateInput: Date | string): number {
  const d = typeof dateInput === 'string' ? parseLocalDate(dateInput) : dateInput;
  const startOfYear = new Date(d.getFullYear(), 0, 1, 12, 0, 0);
  const diff = d.getTime() - startOfYear.getTime();
  return Math.floor(diff / 86400000) + 1;
}

/**
 * Calcula el número de Semana Juliana (semana ISO-8601 del año, Lunes a Domingo)
 */
export function getJulianWeek(dateInput: Date | string): number {
  const d = typeof dateInput === 'string' ? parseLocalDate(dateInput) : new Date(dateInput.getTime());
  const target = new Date(d.valueOf());
  const dayNr = (d.getDay() + 6) % 7; // Lunes = 0, Domingo = 6
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = target.valueOf();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
  }
  return 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
}

/**
 * Obtiene las fechas de los 7 días de una Semana Juliana específica
 */
export function getDatesOfJulianWeek(year: number, week: number): Date[] {
  const jan4 = new Date(year, 0, 4, 12, 0, 0);
  const dayOfWeek = (jan4.getDay() + 6) % 7; // Lunes = 0
  const mondayWeek1 = new Date(jan4.getTime() - dayOfWeek * 86400000);
  const mondayOfTargetWeek = new Date(mondayWeek1.getTime() + (week - 1) * 7 * 86400000);
  
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    days.push(new Date(mondayOfTargetWeek.getTime() + i * 86400000));
  }
  return days;
}

/**
 * Etiqueta de la fase de temporada frutícola para la Semana Juliana
 */
export function getSeasonPhase(week: number): string {
  if (week >= 44 && week <= 47) return 'Cosecha Temprana & Aéreos (Cerezas)';
  if (week >= 48 && week <= 51) return 'Peak Temporada Marítima (Cherry Express)';
  if (week === 52 || week === 1) return 'Cerezas Tardías & Arándanos';
  if (week >= 2 && week <= 8) return 'Arándanos & Uva de Mesa';
  if (week >= 9 && week <= 15) return 'Carozos, Ciruelas & Uvas Tardías';
  if (week >= 16 && week <= 24) return 'Manzanas, Peras & Kiwis';
  if (week >= 25 && week <= 34) return 'Cítricos & Mantención Frigorífica';
  return 'Pre-temporada & Alistamiento de Andén';
}

/**
 * Construye la información completa de una Semana Juliana
 */
export function buildJulianWeekSummary(year: number, week: number, todayStr: string): JulianWeekSummary {
  const dates = getDatesOfJulianWeek(year, week);
  const days: JulianDayInfo[] = dates.map(d => {
    const iso = formatLocalDateToISO(d);
    const dayOfWeek = d.getDay();
    const julianDay = getJulianDay(d);
    return {
      date: d,
      dateStr: iso,
      dayName: DAYS_ES[dayOfWeek],
      dayNumber: d.getDate(),
      monthName: MONTHS_ES[d.getMonth()],
      julianDay,
      julianDayBadge: `DJ-${String(julianDay).padStart(3, '0')}`,
      julianWeek: week,
      julianWeekBadge: `SJ-${String(week).padStart(2, '0')}`,
      isToday: iso === todayStr,
      year: d.getFullYear()
    };
  });

  const startJulianDay = days[0]?.julianDay || 1;
  const endJulianDay = days[days.length - 1]?.julianDay || 7;

  return {
    weekNumber: week,
    year,
    weekBadge: `SJ-${String(week).padStart(2, '0')}`,
    startDateStr: days[0]?.dateStr || '',
    endDateStr: days[days.length - 1]?.dateStr || '',
    startJulianDay,
    endJulianDay,
    days,
    seasonLabel: getSeasonPhase(week)
  };
}
