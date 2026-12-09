import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { isWithinRange } from '@/lib/calendar';
import { formatDateBR, maskBRDateInput, parseBRDateInput } from '@/lib/date';

import { DesktopCalendar } from './DesktopCalendar';

// Campo de data da web no computador. O médico pode DIGITAR (só números; a máscara
// põe os traços) ou escolher no calendário, que abre logo abaixo do campo, ancorado
// nele (sem cobrir a tela). Um clique no dia já grava e fecha; clicar fora, Tab
// para fora ou Esc fecham. Seta para baixo no campo leva o foco ao calendário.
// Datas sempre gravadas em "AAAA-MM-DD".

type DesktopDatePickerProps = {
  value: string;
  onChange: (isoDate: string) => void;
  label?: string;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  maximumDate?: string;
  minimumDate?: string;
  accessibilityLabel?: string;
};

// Altura aproximada do popover (cabeçalho + 6 semanas + rodapé), para decidir se
// ele abre para baixo ou para cima do campo.
const POPOVER_HEIGHT = 360;

type KeyPressEvent = { nativeEvent: { key: string }; preventDefault: () => void };
type DomNode = {
  contains: (n: unknown) => boolean;
  getBoundingClientRect: () => { top: number; bottom: number };
  focus?: () => void;
};

export function DesktopDatePicker({
  value,
  onChange,
  label,
  required = false,
  error,
  disabled = false,
  maximumDate,
  minimumDate,
  accessibilityLabel,
}: DesktopDatePickerProps) {
  const { t } = useTranslation('common');
  const wrapperRef = useRef<View>(null);
  const inputRef = useRef<TextInput>(null);
  // Ao devolver o foco ao campo depois de escolher, o onFocus não deve reabrir.
  const skipNextFocusOpen = useRef(false);

  const [text, setText] = useState(formatDateBR(value));
  const [typedError, setTypedError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [placeAbove, setPlaceAbove] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);

  // A data mudou por fora (calendário, "Limpar", formulário): o texto acompanha.
  // Enquanto o médico digita uma data incompleta, value não muda e o texto fica.
  useEffect(() => {
    setText((current) => (parseBRDateInput(current) === value ? current : formatDateBR(value)));
  }, [value]);

  // Texto digitado inválido ou pela metade não fica no campo ao sair dele: volta
  // para a última data válida (é ela que o formulário vai salvar).
  function settleText() {
    setText(formatDateBR(value));
    setTypedError(null);
  }

  function close() {
    setOpen(false);
  }

  function openPopover() {
    if (disabled || open) return;
    const node = wrapperRef.current as unknown as DomNode | null;
    if (typeof node?.getBoundingClientRect === 'function' && typeof window !== 'undefined') {
      const rect = node.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom;
      setPlaceAbove(below < POPOVER_HEIGHT + 12 && rect.top > below);
    }
    setOpen(true);
  }

  // Clique ou foco fora do campo e do calendário: fecha. Esc fecha e volta ao campo.
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const isOutside = (target: unknown) => {
      const node = wrapperRef.current as unknown as DomNode | null;
      return typeof node?.contains !== 'function' || !node.contains(target);
    };
    const onPointer = (e: Event) => {
      if (isOutside(e.target)) {
        close();
        settleText();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      close();
      focusInput();
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('focusin', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('focusin', onPointer);
      document.removeEventListener('keydown', onKey);
    };
    // settleText/focusInput leem só refs e o value atual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, value]);

  function focusInput() {
    skipNextFocusOpen.current = true;
    inputRef.current?.focus();
  }

  function handleChangeText(raw: string) {
    const masked = maskBRDateInput(raw);
    setText(masked);
    if (masked === '') {
      setTypedError(null);
      if (value) onChange('');
      return;
    }
    const iso = parseBRDateInput(masked);
    if (!iso) {
      // Pela metade é normal enquanto digita; completa e inexistente (31-02) é erro.
      setTypedError(masked.length === 10 ? t('calendar.invalidDate') : null);
      return;
    }
    if (maximumDate && iso > maximumDate) {
      setTypedError(t('calendar.afterMax', { date: formatDateBR(maximumDate) }));
      return;
    }
    if (minimumDate && iso < minimumDate) {
      setTypedError(t('calendar.beforeMin', { date: formatDateBR(minimumDate) }));
      return;
    }
    setTypedError(null);
    if (iso !== value) onChange(iso);
  }

  function handleKeyPress(e: KeyPressEvent) {
    const { key } = e.nativeEvent;
    if (key === 'ArrowDown') {
      e.preventDefault();
      openPopover();
      setFocusRequest((n) => n + 1);
    } else if (key === 'Enter') {
      close();
    }
  }

  function handleSelect(iso: string) {
    if (!isWithinRange(iso, minimumDate, maximumDate)) return;
    setTypedError(null);
    setText(formatDateBR(iso));
    if (iso !== value) onChange(iso);
    close();
    focusInput();
  }

  function handleClear() {
    setTypedError(null);
    setText('');
    if (value) onChange('');
    close();
    focusInput();
  }

  function toggleFromIcon() {
    if (open) {
      close();
      return;
    }
    openPopover();
    setFocusRequest((n) => n + 1);
  }

  const shownError = error ?? typedError ?? undefined;
  const borderColor = shownError
    ? Colors.error
    : focused || open
      ? Colors.inputBorderFocus
      : Colors.inputBorder;

  return (
    // Aberto, o campo fica acima dos campos seguintes (o popover passa por cima deles).
    <View ref={wrapperRef} style={[styles.wrapper, open && styles.wrapperOpen]}>
      {label && (
        <Text style={styles.label}>
          {label}
          {required && <Text style={styles.required}> *</Text>}
        </Text>
      )}

      <View style={[styles.field, { borderColor }, disabled && styles.disabled]}>
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={handleChangeText}
          onFocus={() => {
            setFocused(true);
            if (skipNextFocusOpen.current) {
              skipNextFocusOpen.current = false;
              return;
            }
            openPopover();
          }}
          onBlur={() => setFocused(false)}
          onKeyPress={handleKeyPress}
          // Clique no campo já focado (calendário fechado com Esc): reabre.
          onPressIn={openPopover}
          placeholder={t('datePlaceholder')}
          placeholderTextColor={Colors.textSubtle}
          editable={!disabled}
          inputMode="numeric"
          maxLength={10}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={t('calendar.typeHint')}
          style={styles.input}
        />
        <Pressable
          onPress={toggleFromIcon}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={t('calendar.openCalendar')}
          accessibilityState={{ expanded: open, disabled }}
          style={({ hovered }: { hovered?: boolean; pressed: boolean }) => [
            styles.iconButton,
            (hovered || open) && !disabled && styles.iconButtonActive,
          ]}
        >
          <Ionicons
            name="calendar-outline"
            size={18}
            color={open ? Colors.primary : Colors.textMuted}
          />
        </Pressable>
      </View>

      {shownError && <Text style={styles.errorText}>{shownError}</Text>}

      {open && (
        <View
          style={[styles.popover, placeAbove ? styles.popoverAbove : styles.popoverBelow]}
          testID="desktop-date-popover"
        >
          <DesktopCalendar
            value={value}
            onSelect={handleSelect}
            onClear={handleClear}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            focusRequest={focusRequest}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    marginBottom: Spacing.sm,
    position: 'relative',
  },
  wrapperOpen: {
    zIndex: 50,
  },
  label: {
    fontSize: 14,
    fontFamily: Typography.bodyMedium,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  required: {
    color: Colors.error,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    minHeight: TouchTarget.min,
    paddingLeft: Spacing.md,
    paddingRight: 4,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: Typography.body,
    color: Colors.text,
    paddingVertical: 10,
    // A borda do campo inteiro já mostra o foco.
    outlineStyle: 'none',
  } as object,
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  } as object,
  iconButtonActive: {
    backgroundColor: Colors.surfaceMuted,
  },
  disabled: {
    opacity: 0.5,
  },
  errorText: {
    fontSize: 12,
    fontFamily: Typography.body,
    color: Colors.error,
    marginTop: Spacing.xs,
  },
  popover: {
    position: 'absolute',
    left: 0,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    shadowColor: Colors.foreground,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
  },
  popoverBelow: {
    top: '100%',
    marginTop: 4,
  },
  popoverAbove: {
    bottom: '100%',
    marginBottom: 4,
  },
});
