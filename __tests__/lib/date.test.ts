import { describe, expect, it } from '@jest/globals';

import {
  clampIsoDate,
  daysInMonth,
  firstWeekdayOfMonth,
  formatDateBR,
  isoToday,
  isoToLocalDate,
  localDateToIso,
  maskBRDateInput,
  parseBRDateInput,
  parseISODate,
  toISODate,
} from '@/lib/date';

describe('formatDateBR', () => {
  it('formata ISO válido no padrão dd-mm-yyyy', () => {
    expect(formatDateBR('2026-07-26')).toBe('26-07-2026');
  });

  it('preserva zeros à esquerda no dia e mês', () => {
    expect(formatDateBR('2024-01-05')).toBe('05-01-2024');
  });

  it('retorna string vazia para string vazia', () => {
    expect(formatDateBR('')).toBe('');
  });

  it('retorna string vazia para undefined', () => {
    expect(formatDateBR(undefined)).toBe('');
  });

  it('retorna string vazia para null', () => {
    expect(formatDateBR(null)).toBe('');
  });

  it('retorna string vazia para ISO malformado (sem padding correto)', () => {
    expect(formatDateBR('2024-1-5')).toBe('');
  });

  it('retorna string vazia para string totalmente inválida', () => {
    expect(formatDateBR('não é data')).toBe('');
  });

  it('retorna string vazia para formato brasileiro (dd/mm/yyyy)', () => {
    expect(formatDateBR('26/07/2026')).toBe('');
  });
});

describe('parseISODate', () => {
  it('parseia ISO válido retornando ano, mês (0-indexed) e dia', () => {
    expect(parseISODate('2026-07-26')).toEqual({ year: 2026, month: 6, day: 26 });
  });

  it('parseia janeiro como month 0', () => {
    expect(parseISODate('2024-01-15')).toEqual({ year: 2024, month: 0, day: 15 });
  });

  it('parseia dezembro como month 11', () => {
    expect(parseISODate('2024-12-31')).toEqual({ year: 2024, month: 11, day: 31 });
  });

  it('retorna null para string malformada', () => {
    expect(parseISODate('2024-1-5')).toBeNull();
  });

  it('retorna null para string vazia', () => {
    expect(parseISODate('')).toBeNull();
  });

  it('retorna null para formato brasileiro', () => {
    expect(parseISODate('26/07/2026')).toBeNull();
  });
});

describe('toISODate', () => {
  it('formata (2026, 6, 26) como 2026-07-26 (month é 0-indexed)', () => {
    expect(toISODate(2026, 6, 26)).toBe('2026-07-26');
  });

  it('aplica padding de zero no mês e dia de um dígito', () => {
    expect(toISODate(2024, 0, 5)).toBe('2024-01-05');
  });

  it('formata mês 11 (dezembro) como 12 no ISO', () => {
    expect(toISODate(2024, 11, 31)).toBe('2024-12-31');
  });
});

describe('round-trip parseISODate → toISODate', () => {
  it('parse + to devolve o ISO original', () => {
    const iso = '2026-07-26';
    const parsed = parseISODate(iso);
    expect(parsed).not.toBeNull();
    if (!parsed) return;
    expect(toISODate(parsed.year, parsed.month, parsed.day)).toBe(iso);
  });

  it('round-trip funciona para janeiro e dezembro', () => {
    for (const iso of ['2024-01-01', '2024-12-31', '2000-02-29']) {
      const parsed = parseISODate(iso);
      expect(parsed).not.toBeNull();
      if (!parsed) return;
      expect(toISODate(parsed.year, parsed.month, parsed.day)).toBe(iso);
    }
  });
});

describe('daysInMonth', () => {
  it('janeiro tem 31 dias', () => {
    expect(daysInMonth(2024, 0)).toBe(31);
  });

  it('abril tem 30 dias', () => {
    expect(daysInMonth(2024, 3)).toBe(30);
  });

  it('dezembro tem 31 dias', () => {
    expect(daysInMonth(2024, 11)).toBe(31);
  });

  it('fevereiro tem 29 dias em ano bissexto (2024)', () => {
    expect(daysInMonth(2024, 1)).toBe(29);
  });

  it('fevereiro tem 28 dias em ano não-bissexto (2023)', () => {
    expect(daysInMonth(2023, 1)).toBe(28);
  });

  it('fevereiro tem 28 dias em 2100 (não-bissexto — divisível por 100 mas não por 400)', () => {
    expect(daysInMonth(2100, 1)).toBe(28);
  });

  it('fevereiro tem 29 dias em 2000 (bissexto — divisível por 400)', () => {
    expect(daysInMonth(2000, 1)).toBe(29);
  });
});

describe('firstWeekdayOfMonth', () => {
  // Sanity checks com datas conhecidas (0=Domingo, 6=Sábado)
  it('1º de janeiro de 2024 é uma segunda-feira (weekday 1)', () => {
    expect(firstWeekdayOfMonth(2024, 0)).toBe(1);
  });

  it('1º de dezembro de 2024 é um domingo (weekday 0)', () => {
    expect(firstWeekdayOfMonth(2024, 11)).toBe(0);
  });

  it('1º de julho de 2026 é uma quarta-feira (weekday 3)', () => {
    expect(firstWeekdayOfMonth(2026, 6)).toBe(3);
  });

  it('retorna um valor entre 0 e 6', () => {
    for (let month = 0; month < 12; month++) {
      const weekday = firstWeekdayOfMonth(2024, month);
      expect(weekday).toBeGreaterThanOrEqual(0);
      expect(weekday).toBeLessThanOrEqual(6);
    }
  });
});

describe('isoToday', () => {
  it('retorna string no formato ISO yyyy-mm-dd', () => {
    expect(isoToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('começa com o ano atual (local)', () => {
    const currentYear = new Date().getFullYear();
    expect(isoToday().startsWith(String(currentYear))).toBe(true);
  });

  it('é parseável por parseISODate (round-trip)', () => {
    const today = isoToday();
    const parsed = parseISODate(today);
    expect(parsed).not.toBeNull();
    if (!parsed) return;
    expect(toISODate(parsed.year, parsed.month, parsed.day)).toBe(today);
  });
});

describe('isoToday — fuso local', () => {
  it('usa a data local, não UTC (22h no Brasil ainda é o mesmo dia)', () => {
    const lateEvening = new Date(2026, 10, 6, 23, 30);
    expect(isoToday(lateEvening)).toBe('2026-11-06');
  });
});

describe('isoToLocalDate / localDateToIso (seletor nativo do iOS)', () => {
  it('ida e volta sem perder um dia por fuso', () => {
    const d = isoToLocalDate('1990-05-17');
    expect(d && [d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([1990, 4, 17, 0]);
    expect(d && localDateToIso(d)).toBe('1990-05-17');
    expect(localDateToIso(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('ISO inválido: null', () => {
    expect(isoToLocalDate('')).toBeNull();
    expect(isoToLocalDate('17/05/1990')).toBeNull();
  });
});

describe('clampIsoDate', () => {
  it('prende a data entre mínimo e máximo', () => {
    expect(clampIsoDate('2026-12-05', undefined, '2026-01-31')).toBe('2026-01-31');
    expect(clampIsoDate('1900-01-01', '1920-01-01')).toBe('1920-01-01');
    expect(clampIsoDate('2000-06-15', '1920-01-01', '2026-12-05')).toBe('2000-06-15');
  });
});

describe('maskBRDateInput', () => {
  it('põe os traços enquanto o médico digita', () => {
    expect(maskBRDateInput('1')).toBe('1');
    expect(maskBRDateInput('170')).toBe('17-0');
    expect(maskBRDateInput('17051')).toBe('17-05-1');
    expect(maskBRDateInput('17051990')).toBe('17-05-1990');
  });

  it('aceita data colada com barra e ignora dígitos a mais', () => {
    expect(maskBRDateInput('17/05/1990')).toBe('17-05-1990');
    expect(maskBRDateInput('170519901')).toBe('17-05-1990');
    expect(maskBRDateInput('')).toBe('');
  });
});

describe('parseBRDateInput', () => {
  it('converte DD-MM-AAAA e DD/MM/AAAA para AAAA-MM-DD', () => {
    expect(parseBRDateInput('17-05-1990')).toBe('1990-05-17');
    expect(parseBRDateInput('01/12/2026')).toBe('2026-12-01');
  });

  it('recusa data incompleta ou que não existe', () => {
    expect(parseBRDateInput('17-05-19')).toBeNull();
    expect(parseBRDateInput('31-02-2026')).toBeNull();
    expect(parseBRDateInput('29-02-2027')).toBeNull();
    expect(parseBRDateInput('29-02-2028')).toBe('2028-02-29');
    expect(parseBRDateInput('10-13-2026')).toBeNull();
    expect(parseBRDateInput('00-05-2026')).toBeNull();
  });
});
