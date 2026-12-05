import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { Colors, Typography } from '@/constants/theme';
import {
  applyCalendarKey,
  calendarKeyAction,
  isMonthAllowed,
  isWithinRange,
  monthWeeks,
  withMonthYear,
  yearOptions,
} from '@/lib/calendar';
import { clampIsoDate, formatDateBR, isoToday, parseISODate } from '@/lib/date';

// Calendário inline da web (e do Android), com o mesmo comportamento do UIDatePicker
// "inline" do iOS: "mês ano ›" à esquerda abre as rodas de mês e ano; ‹ › trocam o
// mês; grade só com os dias do mês; dia escolhido em destaque. No iPhone o
// DatePickerInput usa o calendário nativo da Apple, não este.
// Teclado (web): Tab chega à grade; setas mudam o dia, Page Up/Down o mês, Enter
// conclui. Nas rodas, setas para cima/baixo mudam o mês ou o ano.

type InlineCalendarProps = {
  value: string; // "AAAA-MM-DD" ou "" (sem data)
  onChange: (iso: string) => void;
  minimumDate?: string;
  maximumDate?: string;
  onSubmit?: () => void;
};

// react-native-web repassa onKeyDown para o elemento; o tipo do RN não tem a prop.
type KeyEvent = { key: string; preventDefault: () => void };
function keyDownProps(handler: (e: KeyEvent) => void): object {
  return { onKeyDown: handler };
}

const ROW = 36;
const VISIBLE_ROWS = 5;

export function InlineCalendar({
  value,
  onChange,
  minimumDate,
  maximumDate,
  onSubmit,
}: InlineCalendarProps) {
  const { t } = useTranslation('common');
  const todayIso = isoToday();
  const start =
    parseISODate(value || clampIsoDate(todayIso, minimumDate, maximumDate)) ??
    parseISODate(todayIso);
  const [viewYear, setViewYear] = useState(start?.year ?? 2000);
  const [viewMonth, setViewMonth] = useState(start?.month ?? 0);
  const [mode, setMode] = useState<'days' | 'monthYear'>('days');

  // A data mudou por fora ("Hoje") ou pelo teclado: mostra o mês dela.
  useEffect(() => {
    const parsed = value ? parseISODate(value) : null;
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [value]);

  const months = t('calendar.months', { returnObjects: true }) as string[];
  const weekdays = t('calendar.weekdaysShort', { returnObjects: true }) as string[];
  const weeks = useMemo(() => monthWeeks(viewYear, viewMonth), [viewYear, viewMonth]);
  const years = useMemo(
    () => yearOptions(Number(todayIso.slice(0, 4)), minimumDate, maximumDate),
    [todayIso, minimumDate, maximumDate],
  );

  const prev = viewMonth === 0 ? { y: viewYear - 1, m: 11 } : { y: viewYear, m: viewMonth - 1 };
  const next = viewMonth === 11 ? { y: viewYear + 1, m: 0 } : { y: viewYear, m: viewMonth + 1 };
  const canPrev = isMonthAllowed(prev.y, prev.m, minimumDate, maximumDate);
  const canNext = isMonthAllowed(next.y, next.m, minimumDate, maximumDate);

  function showMonth(year: number, month: number) {
    setViewYear(year);
    setViewMonth(month);
  }

  // Nas rodas, como no iOS: muda o mês/ano mostrado e leva a data escolhida junto.
  function pickMonthYear(year: number, month: number) {
    showMonth(year, month);
    if (value) onChange(clampIsoDate(withMonthYear(value, year, month), minimumDate, maximumDate));
  }

  function handleGridKey(e: KeyEvent) {
    const action = calendarKeyAction(e.key);
    if (!action) return;
    e.preventDefault();
    if ('submit' in action) {
      onSubmit?.();
      return;
    }
    onChange(applyCalendarKey(action, value, todayIso, minimumDate, maximumDate));
  }

  const title = t('calendar.monthYear', { month: months[viewMonth], year: viewYear });

  return (
    <View>
      <View style={styles.header}>
        <Pressable
          onPress={() => setMode(mode === 'days' ? 'monthYear' : 'days')}
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${t('calendar.selectMonthYear')}`}
          accessibilityState={{ expanded: mode === 'monthYear' }}
          style={styles.titleButton}
        >
          <Text style={[styles.title, mode === 'monthYear' && styles.titleActive]}>{title}</Text>
          <Ionicons
            name={mode === 'days' ? 'chevron-forward' : 'chevron-down'}
            size={16}
            color={Colors.primary}
          />
        </Pressable>

        {mode === 'days' && (
          <View style={styles.arrows}>
            <ArrowButton
              icon="chevron-back"
              label={t('calendar.previousMonth')}
              disabled={!canPrev}
              onPress={() => showMonth(prev.y, prev.m)}
            />
            <ArrowButton
              icon="chevron-forward"
              label={t('calendar.nextMonth')}
              disabled={!canNext}
              onPress={() => showMonth(next.y, next.m)}
            />
          </View>
        )}
      </View>

      {mode === 'days' ? (
        <View
          focusable
          accessibilityLabel={`${t('calendar.gridHint')}${value ? ` ${formatDateBR(value)}` : ''}`}
          style={styles.grid}
          testID="inline-calendar-grid"
          {...keyDownProps(handleGridKey)}
        >
          <View style={styles.row}>
            {weekdays.map((wd, i) => (
              <Text key={`${wd}-${i}`} style={styles.weekday}>
                {wd.toLocaleUpperCase()}
              </Text>
            ))}
          </View>
          {weeks.map((week, w) => (
            <View key={`w${w}`} style={styles.row}>
              {week.map((cell, i) => {
                if (!cell) return <View key={`e${w}-${i}`} style={styles.cell} />;
                const selected = cell.iso === value;
                const isToday = cell.iso === todayIso;
                const allowed = isWithinRange(cell.iso, minimumDate, maximumDate);
                return (
                  <View key={cell.iso} style={styles.cell}>
                    <Pressable
                      onPress={() => allowed && onChange(cell.iso)}
                      disabled={!allowed}
                      // Fora da ordem do Tab: a grade inteira é um ponto de foco (setas).
                      focusable={false}
                      accessibilityRole="button"
                      accessibilityLabel={formatDateBR(cell.iso)}
                      accessibilityState={{ selected, disabled: !allowed }}
                      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
                        styles.day,
                        (hovered || pressed) && allowed && !selected && styles.dayHover,
                        selected && styles.daySelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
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
      ) : (
        <View style={styles.wheels}>
          <Wheel
            label={t('calendar.month')}
            items={months.map((name, m) => ({
              key: m,
              label: name,
              disabled: !isMonthAllowed(viewYear, m, minimumDate, maximumDate),
            }))}
            selectedKey={viewMonth}
            onSelect={(m) => pickMonthYear(viewYear, m)}
            onDone={() => setMode('days')}
          />
          <Wheel
            label={t('calendar.year')}
            items={years.map((y) => ({ key: y, label: String(y), disabled: false }))}
            selectedKey={viewYear}
            onSelect={(y) => {
              // Ano novo sem o mês atual dentro do limite: vai para o mês permitido mais próximo.
              let month = viewMonth;
              if (!isMonthAllowed(y, month, minimumDate, maximumDate)) {
                const allowed = Array.from({ length: 12 }, (_, m) => m).filter((m) =>
                  isMonthAllowed(y, m, minimumDate, maximumDate),
                );
                month = allowed.reduce(
                  (best, m) => (Math.abs(m - viewMonth) < Math.abs(best - viewMonth) ? m : best),
                  allowed[0] ?? month,
                );
              }
              pickMonthYear(y, month);
            }}
            onDone={() => setMode('days')}
          />
        </View>
      )}
    </View>
  );
}

function ArrowButton({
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
      hitSlop={6}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.arrow,
        (hovered || pressed) && !disabled && styles.dayHover,
      ]}
    >
      <Ionicons name={icon} size={22} color={disabled ? Colors.inputBorder : Colors.primary} />
    </Pressable>
  );
}

type WheelItem = { key: number; label: string; disabled: boolean };

// "Roda" de mês ou ano: lista rolável com o item escolhido em destaque no meio.
// Clique escolhe; com foco, as setas para cima/baixo andam um item e Enter volta à grade.
function Wheel({
  label,
  items,
  selectedKey,
  onSelect,
  onDone,
}: {
  label: string;
  items: WheelItem[];
  selectedKey: number;
  onSelect: (key: number) => void;
  onDone: () => void;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const index = Math.max(
    0,
    items.findIndex((item) => item.key === selectedKey),
  );

  useEffect(() => {
    // O item escolhido fica no meio da roda (o padding de cima é de 2 linhas).
    const id = setTimeout(
      () => scrollRef.current?.scrollTo({ y: index * ROW, animated: false }),
      0,
    );
    return () => clearTimeout(id);
  }, [index]);

  function move(delta: number) {
    for (let i = index + delta; i >= 0 && i < items.length; i += delta) {
      if (!items[i].disabled) {
        onSelect(items[i].key);
        return;
      }
    }
  }

  function handleKey(e: KeyEvent) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      move(e.key === 'ArrowUp' ? -1 : 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onDone();
    }
  }

  return (
    <View
      focusable
      accessibilityLabel={`${label}: ${items[index]?.label ?? ''}`}
      style={styles.wheel}
      {...keyDownProps(handleKey)}
    >
      <View pointerEvents="none" style={styles.wheelBand} />
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.wheelContent}
      >
        {items.map((item) => {
          const selected = item.key === selectedKey;
          return (
            <Pressable
              key={item.key}
              onPress={() => !item.disabled && onSelect(item.key)}
              disabled={item.disabled}
              focusable={false}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              accessibilityState={{ selected, disabled: item.disabled }}
              style={styles.wheelItem}
            >
              <Text
                style={[
                  styles.wheelText,
                  selected && styles.wheelTextSelected,
                  item.disabled && styles.dayTextDisabled,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const DAY_SIZE = 40;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  titleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingRight: 8,
  },
  title: {
    fontSize: 17,
    fontFamily: Typography.headingSemiBold,
    color: Colors.foreground,
  },
  titleActive: {
    color: Colors.primary,
  },
  arrows: {
    flexDirection: 'row',
    gap: 8,
  },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    borderRadius: 12,
    paddingBottom: 4,
  },
  row: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontFamily: Typography.bodyMedium,
    color: Colors.textSubtle,
    paddingVertical: 6,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    minHeight: DAY_SIZE + 4,
  },
  day: {
    width: DAY_SIZE,
    height: DAY_SIZE,
    borderRadius: DAY_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayHover: {
    backgroundColor: Colors.surfaceMuted,
  },
  daySelected: {
    backgroundColor: Colors.primarySoft,
  },
  dayText: {
    fontSize: 17,
    fontFamily: Typography.body,
    color: Colors.text,
  },
  dayTextToday: {
    color: Colors.primary,
    fontFamily: Typography.bodyMedium,
  },
  dayTextDisabled: {
    color: Colors.inputBorder,
  },
  dayTextSelected: {
    color: Colors.primary,
    fontFamily: Typography.bodyBold,
  },
  wheels: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 8,
  },
  wheel: {
    flex: 1,
    height: ROW * VISIBLE_ROWS,
    borderRadius: 12,
    overflow: 'hidden',
  },
  wheelBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ROW * 2,
    height: ROW,
    borderRadius: 10,
    backgroundColor: Colors.surfaceMuted,
  },
  wheelContent: {
    paddingVertical: ROW * 2,
  },
  wheelItem: {
    height: ROW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelText: {
    fontSize: 18,
    fontFamily: Typography.body,
    color: Colors.textMuted,
  },
  wheelTextSelected: {
    color: Colors.text,
    fontFamily: Typography.bodyMedium,
    fontSize: 20,
  },
});
