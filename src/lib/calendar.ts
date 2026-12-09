import {
  clampIsoDate,
  daysInMonth,
  firstWeekdayOfMonth,
  isoToLocalDate,
  localDateToIso,
  parseISODate,
  toISODate,
} from './date';

// Regras do calendário inline da web (mesmo comportamento do UIDatePicker "inline" do
// iOS): grade só com os dias do mês, semana começando no domingo (padrão pt-BR),
// setas do teclado, limites mínimo/máximo e troca de mês/ano mantendo o dia.
// Datas sempre em "AAAA-MM-DD" (o formato salvo no banco).

export type MonthCell = { iso: string; day: number } | null;

/** Semanas do mês (7 colunas, domingo primeiro); null nas casas antes do dia 1 e depois do último. */
export function monthWeeks(year: number, month: number): MonthCell[][] {
  const cells: MonthCell[] = Array.from({ length: firstWeekdayOfMonth(year, month) }, () => null);
  for (let day = 1; day <= daysInMonth(year, month); day += 1) {
    cells.push({ iso: toISODate(year, month, day), day });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: MonthCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export function isWithinRange(iso: string, minimum?: string, maximum?: string): boolean {
  if (maximum && iso > maximum) return false;
  if (minimum && iso < minimum) return false;
  return true;
}

export function addDaysIso(iso: string, days: number): string {
  const date = isoToLocalDate(iso);
  if (!date) return iso;
  date.setDate(date.getDate() + days);
  return localDateToIso(date);
}

/** Mesmo dia em outro mês/ano; se o mês for mais curto, vai para o último dia (31/01 → 28/02). */
export function withMonthYear(iso: string, year: number, month: number): string {
  const parsed = parseISODate(iso);
  const day = Math.min(parsed?.day ?? 1, daysInMonth(year, month));
  return toISODate(year, month, day);
}

export function addMonthsIso(iso: string, months: number): string {
  const parsed = parseISODate(iso);
  if (!parsed) return iso;
  const total = parsed.year * 12 + parsed.month + months;
  return withMonthYear(iso, Math.floor(total / 12), ((total % 12) + 12) % 12);
}

/** O mês tem pelo menos um dia dentro dos limites? */
export function isMonthAllowed(
  year: number,
  month: number,
  minimum?: string,
  maximum?: string,
): boolean {
  const first = toISODate(year, month, 1);
  const last = toISODate(year, month, daysInMonth(year, month));
  if (maximum && first > maximum) return false;
  if (minimum && last < minimum) return false;
  return true;
}

/** Anos da roda: do ano mínimo (ou 120 anos atrás) ao máximo (ou 10 anos à frente). */
export function yearOptions(currentYear: number, minimum?: string, maximum?: string): number[] {
  const from = minimum ? Number(minimum.slice(0, 4)) : currentYear - 120;
  const to = maximum ? Number(maximum.slice(0, 4)) : currentYear + 10;
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
}

export type CalendarKeyAction = { days: number } | { months: number } | { submit: true } | null;

/** Teclado na grade: setas mudam o dia, Page Up/Down o mês, Enter conclui. */
export function calendarKeyAction(key: string): CalendarKeyAction {
  switch (key) {
    case 'ArrowLeft':
      return { days: -1 };
    case 'ArrowRight':
      return { days: 1 };
    case 'ArrowUp':
      return { days: -7 };
    case 'ArrowDown':
      return { days: 7 };
    case 'PageUp':
      return { months: -1 };
    case 'PageDown':
      return { months: 1 };
    case 'Enter':
      return { submit: true };
    default:
      return null;
  }
}

/** Aplica a tecla à data (sem data: parte de hoje), sempre dentro dos limites. */
export function applyCalendarKey(
  action: { days: number } | { months: number },
  current: string,
  today: string,
  minimum?: string,
  maximum?: string,
): string {
  const base = current || clampIsoDate(today, minimum, maximum);
  const next = 'days' in action ? addDaysIso(base, action.days) : addMonthsIso(base, action.months);
  return clampIsoDate(next, minimum, maximum);
}

export type FullMonthCell = { iso: string; day: number; inMonth: boolean };

/**
 * Grade fixa de 6 semanas (42 casas, domingo primeiro) do calendário da web no
 * computador: os dias do mês anterior e do seguinte preenchem as pontas (em cinza),
 * e a altura do popover não pula ao trocar de mês.
 */
export function monthGrid(year: number, month: number): FullMonthCell[][] {
  const lead = firstWeekdayOfMonth(year, month);
  const cells: FullMonthCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const date = new Date(year, month, 1 - lead + i);
    cells.push({
      iso: localDateToIso(date),
      day: date.getDate(),
      inMonth: date.getMonth() === month,
    });
  }
  const weeks: FullMonthCell[][] = [];
  for (let i = 0; i < 42; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Teclado no calendário do computador: além das setas, Home/End vão ao início/fim da semana. */
export function desktopCalendarKeyAction(
  key: string,
  shiftKey: boolean,
): { days: number } | { months: number } | { select: true } | null {
  switch (key) {
    case 'ArrowLeft':
      return { days: -1 };
    case 'ArrowRight':
      return { days: 1 };
    case 'ArrowUp':
      return { days: -7 };
    case 'ArrowDown':
      return { days: 7 };
    case 'PageUp':
      return shiftKey ? { months: -12 } : { months: -1 };
    case 'PageDown':
      return shiftKey ? { months: 12 } : { months: 1 };
    case 'Enter':
    case ' ':
      return { select: true };
    default:
      return null;
  }
}
