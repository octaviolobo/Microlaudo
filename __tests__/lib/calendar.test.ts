import { describe, expect, it } from '@jest/globals';

import {
  addDaysIso,
  addMonthsIso,
  applyCalendarKey,
  calendarKeyAction,
  desktopCalendarKeyAction,
  isMonthAllowed,
  isWithinRange,
  monthGrid,
  monthWeeks,
  withMonthYear,
  yearOptions,
} from '@/lib/calendar';

describe('monthWeeks', () => {
  it('semana começa no domingo e só tem os dias do mês', () => {
    // Dezembro de 2026 começa numa terça-feira.
    const weeks = monthWeeks(2026, 11);
    expect(weeks[0].slice(0, 2)).toEqual([null, null]);
    expect(weeks[0][2]).toEqual({ iso: '2026-12-01', day: 1 });
    const days = weeks.flat().filter(Boolean);
    expect(days).toHaveLength(31);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('fevereiro de ano bissexto tem 29 dias', () => {
    expect(monthWeeks(2028, 1).flat().filter(Boolean)).toHaveLength(29);
  });
});

describe('datas', () => {
  it('soma dias e meses atravessando mês e ano', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
    expect(addMonthsIso('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsIso('2026-01-15', -1)).toBe('2025-12-15');
  });

  it('troca mês/ano mantendo o dia (ou o último dia do mês)', () => {
    expect(withMonthYear('1990-05-17', 1985, 10)).toBe('1985-11-17');
    expect(withMonthYear('2026-03-31', 2026, 3)).toBe('2026-04-30');
  });

  it('limites', () => {
    expect(isWithinRange('2026-12-06', undefined, '2026-12-05')).toBe(false);
    expect(isWithinRange('2026-12-05', undefined, '2026-12-05')).toBe(true);
    expect(isMonthAllowed(2027, 0, undefined, '2026-12-05')).toBe(false);
    expect(isMonthAllowed(2026, 11, undefined, '2026-12-05')).toBe(true);
    expect(isMonthAllowed(1919, 11, '1920-01-01')).toBe(false);
  });

  it('anos da roda vão até o limite', () => {
    const years = yearOptions(2026, undefined, '2026-12-05');
    expect(years[0]).toBe(1906);
    expect(years[years.length - 1]).toBe(2026);
    expect(yearOptions(2026).slice(-1)[0]).toBe(2036);
  });
});

describe('teclado', () => {
  it('setas, Page Up/Down e Enter', () => {
    expect(calendarKeyAction('ArrowLeft')).toEqual({ days: -1 });
    expect(calendarKeyAction('ArrowDown')).toEqual({ days: 7 });
    expect(calendarKeyAction('PageUp')).toEqual({ months: -1 });
    expect(calendarKeyAction('Enter')).toEqual({ submit: true });
    expect(calendarKeyAction('a')).toBeNull();
  });

  it('nunca passa do limite; sem data, parte de hoje', () => {
    expect(applyCalendarKey({ days: 1 }, '2026-12-05', '2026-12-05', undefined, '2026-12-05')).toBe(
      '2026-12-05',
    );
    expect(applyCalendarKey({ days: 7 }, '', '2026-12-05')).toBe('2026-12-12');
    expect(applyCalendarKey({ months: -1 }, '2026-03-31', '2026-12-05')).toBe('2026-02-28');
  });
});

describe('monthGrid (calendário da web no computador)', () => {
  it('sempre 6 semanas de 7 dias, com as pontas do mês vizinho marcadas', () => {
    // Dezembro de 2026 começa numa terça: domingo e segunda são 29 e 30 de novembro.
    const weeks = monthGrid(2026, 11);
    expect(weeks).toHaveLength(6);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0][0]).toEqual({ iso: '2026-11-29', day: 29, inMonth: false });
    expect(weeks[0][2]).toEqual({ iso: '2026-12-01', day: 1, inMonth: true });
    expect(weeks.flat().filter((c) => c.inMonth)).toHaveLength(31);
    expect(weeks[5][6]).toEqual({ iso: '2027-01-09', day: 9, inMonth: false });
  });

  it('virada de ano para trás (janeiro mostra o fim de dezembro)', () => {
    // Janeiro de 2027 começa numa sexta.
    expect(monthGrid(2027, 0)[0][0].iso).toBe('2026-12-27');
  });
});

describe('desktopCalendarKeyAction', () => {
  it('setas, Page Up/Down (com Shift troca o ano), Enter e espaço', () => {
    expect(desktopCalendarKeyAction('ArrowUp', false)).toEqual({ days: -7 });
    expect(desktopCalendarKeyAction('PageDown', false)).toEqual({ months: 1 });
    expect(desktopCalendarKeyAction('PageUp', true)).toEqual({ months: -12 });
    expect(desktopCalendarKeyAction('Enter', false)).toEqual({ select: true });
    expect(desktopCalendarKeyAction(' ', false)).toEqual({ select: true });
    expect(desktopCalendarKeyAction('a', false)).toBeNull();
  });
});
