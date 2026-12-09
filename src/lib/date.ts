const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// Data local do aparelho. toISOString() usaria UTC: no Brasil, depois das 21h o
// "hoje" virava amanhã (data do exame errada e calendário liberando o dia seguinte).
export function isoToday(now: Date = new Date()): string {
  return toISODate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function formatDateBR(iso: string | undefined | null): string {
  const match = iso ? ISO_PATTERN.exec(iso) : null;
  if (!match) return '';
  const [, year, month, day] = match;
  return `${day}-${month}-${year}`;
}

export function parseISODate(iso: string): { year: number; month: number; day: number } | null {
  const match = ISO_PATTERN.exec(iso);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]) };
}

export function toISODate(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

// "AAAA-MM-DD" <-> Date local (meia-noite no fuso do aparelho), para o seletor de data
// nativo do iOS, que trabalha com Date. Sem passar por UTC: o dia não "volta" um.
export function isoToLocalDate(iso: string): Date | null {
  const parsed = parseISODate(iso);
  return parsed ? new Date(parsed.year, parsed.month, parsed.day) : null;
}

export function localDateToIso(date: Date): string {
  return toISODate(date.getFullYear(), date.getMonth(), date.getDate());
}

// Prende a data entre o mínimo e o máximo (datas ISO se comparam como texto).
export function clampIsoDate(iso: string, minimum?: string, maximum?: string): string {
  if (maximum && iso > maximum) return maximum;
  if (minimum && iso < minimum) return minimum;
  return iso;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export function firstWeekdayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

// Idade em anos completos na data de referência (ex.: data do exame). null se alguma
// data for inválida ou se o nascimento for depois da referência.
export function calculateAge(birthIso: string | null | undefined, referenceIso: string): number | null {
  const birth = birthIso ? parseISODate(birthIso) : null;
  const ref = parseISODate(referenceIso);
  if (!birth || !ref) return null;
  let age = ref.year - birth.year;
  if (ref.month < birth.month || (ref.month === birth.month && ref.day < birth.day)) age -= 1;
  return age >= 0 ? age : null;
}

const MONTHS_PT = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

// "22 de outubro de 2026 às 10:49", no fuso local — rodapé do laudo de USG.
export function formatDateTimeLongBR(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} de ${MONTHS_PT[date.getMonth()]} de ${date.getFullYear()} às ${hh}:${mm}`;
}

// ─── Data digitada (campo de data da web no computador) ───────────────────────
// O médico digita só os números; a máscara põe os traços: "17051990" → "17-05-1990".
// Aceita "/" ou "-" colados de outro lugar (só os dígitos importam).
export function maskBRDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

// "DD-MM-AAAA" (ou com "/") → "AAAA-MM-DD"; null se incompleta ou se o dia não
// existe (31-02, 29-02 fora de ano bissexto, mês 13…).
export function parseBRDateInput(text: string): string | null {
  const match = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(text.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]) - 1;
  const year = Number(match[3]);
  if (year < 1000 || month < 0 || month > 11 || day < 1) return null;
  if (day > daysInMonth(year, month)) return null;
  return toISODate(year, month, day);
}
