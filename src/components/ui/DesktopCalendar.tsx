import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import {
  addDaysIso,
  addMonthsIso,
  desktopCalendarKeyAction,
  isMonthAllowed,
  isWithinRange,
  monthGrid,
  withMonthYear,
  yearOptions,
} from '@/lib/calendar';
import { clampIsoDate, formatDateBR, isoToday, parseISODate } from '@/lib/date';

// Calendário da web no computador (popover do DatePickerInput). Pensado para mouse
// e teclado: mês e ano em listas suspensas (pular para 1985 é um clique, não 40),
// ‹ › trocam o mês, grade fixa de 6 semanas com os dias vizinhos em cinza, hoje com
// contorno e o dia escolhido preenchido. Um clique no dia já escolhe e fecha.
// Teclado: setas andam pelos dias, Page Up/Down trocam o mês (Shift: o ano),
// Enter/espaço escolhem. No celular (inclusive a web no celular) quem aparece é o
// InlineCalendar, igual ao do iPhone.

type DesktopCalendarProps = {
  value: string; // "AAAA-MM-DD" ou ""
  onSelect: (iso: string) => void;
  onClear: () => void;
  minimumDate?: string;
  maximumDate?: string;
  /** Muda de valor para pedir o foco na grade (ex.: seta para baixo no campo). */
  focusRequest?: number;
};

// react-native-web repassa onKeyDown para o elemento; o tipo do RN não tem a prop.
type KeyEvent = { key: string; shiftKey?: boolean; preventDefault: () => void };
function keyDownProps(handler: (e: KeyEvent) => void): object {
  return { onKeyDown: handler };
}

type HoverState = { hovered?: boolean; pressed: boolean };

export function DesktopCalendar({
  value,
  onSelect,
  onClear,
  minimumDate,
  maximumDate,
  focusRequest,
}: DesktopCalendarProps) {
  const { t } = useTranslation('common');
  const todayIso = isoToday();
  const gridRef = useRef<View>(null);
  const [gridFocused, setGridFocused] = useState(false);

  // "Cursor" do teclado e do mês mostrado: começa na data escolhida (ou hoje, dentro
  // do limite). O mês da tela é sempre o do cursor.
  const [active, setActive] = useState(() =>
    clampIsoDate(value || todayIso, minimumDate, maximumDate),
  );
  useEffect(() => {
    if (value) setActive(clampIsoDate(value, minimumDate, maximumDate));
  }, [value, minimumDate, maximumDate]);

  useEffect(() => {
    if (!focusRequest) return;
    const node = gridRef.current as unknown as { focus?: () => void } | null;
    node?.focus?.();
  }, [focusRequest]);

  const view = parseISODate(active) ?? parseISODate(todayIso)!;
  const months = t('calendar.months', { returnObjects: true }) as string[];
  const weekdays = t('calendar.weekdaysShort', { returnObjects: true }) as string[];
  const weeks = useMemo(() => monthGrid(view.year, view.month), [view.year, view.month]);
  const years = useMemo(
    // Mais recente primeiro: o médico costuma procurar anos de nascimento para trás.
    () => yearOptions(Number(todayIso.slice(0, 4)), minimumDate, maximumDate).reverse(),
    [todayIso, minimumDate, maximumDate],
  );

  const prev = view.month === 0 ? { y: view.year - 1, m: 11 } : { y: view.year, m: view.month - 1 };
  const next = view.month === 11 ? { y: view.year + 1, m: 0 } : { y: view.year, m: view.month + 1 };
  const canPrev = isMonthAllowed(prev.y, prev.m, minimumDate, maximumDate);
  const canNext = isMonthAllowed(next.y, next.m, minimumDate, maximumDate);
  const todayAllowed = isWithinRange(todayIso, minimumDate, maximumDate);

  function showMonth(year: number, month: number) {
    setActive(clampIsoDate(withMonthYear(active, year, month), minimumDate, maximumDate));
  }

  function pickYear(year: number) {
    // Ano novo sem o mês atual dentro do limite: vai para o mês permitido mais próximo.
    let month = view.month;
    if (!isMonthAllowed(year, month, minimumDate, maximumDate)) {
      const allowed = Array.from({ length: 12 }, (_, m) => m).filter((m) =>
        isMonthAllowed(year, m, minimumDate, maximumDate),
      );
      month = allowed.reduce(
        (best, m) => (Math.abs(m - view.month) < Math.abs(best - view.month) ? m : best),
        allowed[0] ?? month,
      );
    }
    showMonth(year, month);
  }

  function handleGridKey(e: KeyEvent) {
    const action = desktopCalendarKeyAction(e.key, Boolean(e.shiftKey));
    if (!action) return;
    e.preventDefault();
    if ('select' in action) {
      if (isWithinRange(active, minimumDate, maximumDate)) onSelect(active);
      return;
    }
    const moved = 'days' in action ? addDaysIso(active, action.days) : addMonthsIso(active, action.months);
    setActive(clampIsoDate(moved, minimumDate, maximumDate));
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <NavButton
          icon="chevron-back"
          label={t('calendar.previousMonth')}
          disabled={!canPrev}
          onPress={() => showMonth(prev.y, prev.m)}
        />
        <View style={styles.selects}>
          <DropdownSelect
            label={t('calendar.month')}
            value={view.month}
            options={months.map((name, m) => ({
              value: m,
              label: name,
              disabled: !isMonthAllowed(view.year, m, minimumDate, maximumDate),
            }))}
            onChange={(m) => showMonth(view.year, m)}
          />
          <DropdownSelect
            label={t('calendar.year')}
            value={view.year}
            options={years.map((y) => ({ value: y, label: String(y), disabled: false }))}
            onChange={pickYear}
          />
        </View>
        <NavButton
          icon="chevron-forward"
          label={t('calendar.nextMonth')}
          disabled={!canNext}
          onPress={() => showMonth(next.y, next.m)}
        />
      </View>

      <View
        ref={gridRef}
        focusable
        accessibilityLabel={`${t('calendar.desktopGridHint')} ${formatDateBR(active)}`}
        onFocus={() => setGridFocused(true)}
        onBlur={() => setGridFocused(false)}
        style={styles.grid}
        testID="desktop-calendar-grid"
        {...keyDownProps(handleGridKey)}
      >
        <View style={styles.row}>
          {weekdays.map((wd, i) => (
            <Text key={`${wd}-${i}`} style={styles.weekday}>
              {wd}
            </Text>
          ))}
        </View>
        {weeks.map((week, w) => (
          <View key={`w${w}`} style={styles.row}>
            {week.map((cell) => {
              const selected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              const isActive = gridFocused && cell.iso === active;
              const allowed = isWithinRange(cell.iso, minimumDate, maximumDate);
              return (
                <View key={cell.iso} style={styles.cell}>
                  <Pressable
                    onPress={() => allowed && onSelect(cell.iso)}
                    disabled={!allowed}
                    // A grade inteira é um ponto de foco só (setas); os dias ficam fora do Tab.
                    focusable={false}
                    accessibilityRole="button"
                    accessibilityLabel={formatDateBR(cell.iso)}
                    accessibilityState={{ selected, disabled: !allowed }}
                    style={({ hovered, pressed }: HoverState) => [
                      styles.day,
                      allowed ? styles.dayPointer : styles.dayBlocked,
                      (hovered || pressed) && allowed && !selected && styles.dayHover,
                      isToday && !selected && styles.dayToday,
                      selected && styles.daySelected,
                      isActive && styles.dayActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        !cell.inMonth && styles.dayTextOutside,
                        isToday && styles.dayTextToday,
                        !allowed && styles.dayTextDisabled,
                        selected && styles.dayTextSelected,
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.footer}>
        <FooterButton label={t('calendar.clear')} onPress={onClear} />
        <FooterButton
          label={t('calendar.today')}
          onPress={() => onSelect(todayIso)}
          disabled={!todayAllowed}
          emphasis
        />
      </View>
    </View>
  );
}

function NavButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ hovered, pressed }: HoverState) => [
        styles.nav,
        disabled ? styles.dayBlocked : styles.dayPointer,
        (hovered || pressed) && !disabled && styles.dayHover,
      ]}
    >
      <Ionicons name={icon} size={18} color={disabled ? Colors.inputBorder : Colors.foreground} />
    </Pressable>
  );
}

type SelectOption = { value: number; label: string; disabled: boolean };

// Lista suspensa nativa do navegador (<select>): no computador abre a lista do
// sistema, aceita digitar "19" para pular para 1990 e funciona com leitor de tela.
function DropdownSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number;
  options: SelectOption[];
  onChange: (value: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <View style={[styles.selectWrap, hovered && styles.dayHover]}>
      {createElement(
        'select',
        {
          'aria-label': label,
          value,
          onChange: (e: { target: { value: string } }) => onChange(Number(e.target.value)),
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
          style: selectCss,
        },
        options.map((o) =>
          createElement('option', { key: o.value, value: o.value, disabled: o.disabled }, o.label),
        ),
      )}
      <View pointerEvents="none" style={styles.selectChevron}>
        <Ionicons name="chevron-down" size={14} color={Colors.textMuted} />
      </View>
    </View>
  );
}

function FooterButton({
  label,
  onPress,
  disabled = false,
  emphasis = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  emphasis?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ hovered, pressed }: HoverState) => [
        styles.footerButton,
        disabled ? styles.dayBlocked : styles.dayPointer,
        (hovered || pressed) && !disabled && styles.dayHover,
      ]}
    >
      <Text
        style={[
          styles.footerText,
          emphasis && styles.footerTextEmphasis,
          disabled && styles.dayTextDisabled,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const DAY_SIZE = 36;

// CSS direto do <select> (não passa pelo StyleSheet do RN).
const selectCss = {
  appearance: 'none',
  WebkitAppearance: 'none',
  MozAppearance: 'none',
  background: 'transparent',
  border: 'none',
  outlineOffset: 2,
  fontFamily: Typography.headingSemiBold,
  fontSize: 15,
  color: Colors.foreground,
  padding: '6px 24px 6px 10px',
  borderRadius: Radius.sm,
  cursor: 'pointer',
};

const styles = StyleSheet.create({
  container: {
    width: DAY_SIZE * 7 + Spacing.sm * 2 + 12,
    padding: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  selects: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectWrap: {
    borderRadius: Radius.sm,
    justifyContent: 'center',
  },
  selectChevron: {
    position: 'absolute',
    right: 6,
  },
  nav: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    borderRadius: Radius.sm,
    // O foco da grade aparece no dia do cursor, não em volta da grade inteira.
    outlineStyle: 'none',
  } as object,
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekday: {
    width: DAY_SIZE,
    textAlign: 'center',
    fontSize: 12,
    fontFamily: Typography.bodyMedium,
    color: Colors.textSubtle,
    paddingVertical: 6,
  },
  cell: {
    width: DAY_SIZE,
    height: DAY_SIZE,
    marginVertical: 1,
  },
  day: {
    width: DAY_SIZE,
    height: DAY_SIZE,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dayPointer: { cursor: 'pointer' } as object,
  dayBlocked: { cursor: 'not-allowed' } as object,
  dayHover: {
    backgroundColor: Colors.surfaceMuted,
  },
  dayToday: {
    borderColor: Colors.primary,
  },
  daySelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  dayActive: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: Colors.foreground,
    outlineOffset: 1,
  } as object,
  dayText: {
    fontSize: 14,
    fontFamily: Typography.body,
    color: Colors.text,
  },
  dayTextOutside: {
    color: Colors.textSubtle,
  },
  dayTextToday: {
    color: Colors.primary,
    fontFamily: Typography.bodyBold,
  },
  dayTextDisabled: {
    color: Colors.inputBorder,
  },
  dayTextSelected: {
    color: Colors.primaryForeground,
    fontFamily: Typography.bodyBold,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceMuted,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
  },
  footerButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
  },
  footerText: {
    fontSize: 14,
    fontFamily: Typography.bodyMedium,
    color: Colors.textMuted,
  },
  footerTextEmphasis: {
    color: Colors.primary,
  },
});
