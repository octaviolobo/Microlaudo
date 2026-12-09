import { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTranslation } from 'react-i18next';

import { Colors, Typography, Spacing, Radius, TouchTarget } from '@/constants/theme';
import { clampIsoDate, formatDateBR, isoToday, isoToLocalDate, localDateToIso } from '@/lib/date';
import { isWithinRange } from '@/lib/calendar';
import { useDesktopWeb } from '@/hooks/useDesktopWeb';

import { DesktopDatePicker } from './DesktopDatePicker';
import { InlineCalendar } from './InlineCalendar';

type DatePickerInputProps = {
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

// Campo de data. Abre um cartão com o calendário e os botões Limpar, Hoje e Concluir;
// a data só vai para o formulário ao concluir. Formato salvo: "AAAA-MM-DD".
// - iPhone: calendário nativo da Apple (UIDatePicker "inline": grade do mês, setas e
//   o toque em "mês ano" abre as rodas de mês e ano).
// - Web no celular/tablet (toque ou tela estreita) e Android: InlineCalendar, com o
//   mesmo comportamento do inline do iOS.
// - Web no computador (mouse e tela larga): DesktopDatePicker, campo digitável com o
//   calendário em popover logo abaixo. Troca ao vivo se a janela mudar de tamanho.
export function DatePickerInput(props: DatePickerInputProps) {
  const desktop = useDesktopWeb();
  if (desktop) return <DesktopDatePicker {...props} />;
  return <TouchDatePicker {...props} />;
}

function TouchDatePicker({
  value,
  onChange,
  label,
  required = false,
  error,
  disabled = false,
  maximumDate,
  minimumDate,
  accessibilityLabel,
}: DatePickerInputProps) {
  const { t, i18n } = useTranslation('common');
  const useNativeIosCalendar = Platform.OS === 'ios';

  const [open, setOpen] = useState(false);
  // Data escolhida dentro do calendário; só vai pro formulário ao tocar em "Concluir".
  const [draft, setDraft] = useState(value);

  const todayIso = isoToday();
  // O calendário nativo sempre mostra um dia marcado: sem data escolhida, é hoje
  // (dentro do intervalo permitido). "Concluir" grava o dia que está marcado.
  const nativeShownIso = draft || clampIsoDate(todayIso, minimumDate, maximumDate);

  const borderColor = error ? Colors.error : Colors.inputBorder;

  function openPicker() {
    if (disabled) return;
    setDraft(value);
    setOpen(true);
  }

  function handleToday() {
    if (!isWithinRange(todayIso, minimumDate, maximumDate)) return;
    setDraft(todayIso);
  }

  function handleClear() {
    onChange('');
    setOpen(false);
  }

  function handleDone() {
    const chosen = useNativeIosCalendar ? nativeShownIso : draft;
    if (chosen !== value) onChange(chosen);
    setOpen(false);
  }

  return (
    <View style={styles.wrapper}>
      {label && (
        <Text style={styles.label}>
          {label}
          {required && <Text style={styles.required}> *</Text>}
        </Text>
      )}

      <Pressable
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled, expanded: open }}
        style={[styles.trigger, { borderColor }, disabled && styles.disabled]}
      >
        <Text style={[styles.triggerText, !value && styles.placeholder]} numberOfLines={1}>
          {value ? formatDateBR(value) : t('datePlaceholder')}
        </Text>
        <Ionicons name="calendar-outline" size={20} color={Colors.textMuted} />
      </Pressable>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={() => setOpen(false)}>
            <View style={styles.backdrop} />
          </TouchableWithoutFeedback>

          <View style={styles.card}>
            {useNativeIosCalendar ? (
              <DateTimePicker
                testID="date-picker-ios-inline"
                mode="date"
                display="inline"
                value={isoToLocalDate(nativeShownIso) ?? new Date()}
                onChange={(_event, date) => {
                  if (date) setDraft(localDateToIso(date));
                }}
                maximumDate={maximumDate ? (isoToLocalDate(maximumDate) ?? undefined) : undefined}
                minimumDate={minimumDate ? (isoToLocalDate(minimumDate) ?? undefined) : undefined}
                locale={i18n.language || 'pt-BR'}
                // O app é só tema claro (app.json: userInterfaceStyle "light"); o cartão é
                // branco, então o calendário fica claro também.
                themeVariant="light"
                accentColor={Colors.primary}
                style={styles.nativeCalendar}
              />
            ) : (
              <InlineCalendar
                value={draft}
                onChange={setDraft}
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onSubmit={handleDone}
              />
            )}

            <View style={styles.footer}>
              <View style={styles.footerLinks}>
                <Pressable
                  onPress={handleClear}
                  accessibilityRole="button"
                  style={styles.footerLink}
                >
                  <Text style={styles.footerLinkText}>{t('calendar.clear')}</Text>
                </Pressable>
                <Pressable
                  onPress={handleToday}
                  accessibilityRole="button"
                  style={styles.footerLink}
                >
                  <Text style={styles.footerLinkText}>{t('calendar.today')}</Text>
                </Pressable>
              </View>
              <Pressable
                onPress={handleDone}
                accessibilityRole="button"
                style={({ pressed }) => [styles.doneButton, pressed && styles.doneButtonPressed]}
              >
                <Text style={styles.doneText}>{t('calendar.done')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    marginBottom: Spacing.sm,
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
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    minHeight: TouchTarget.min,
  },
  triggerText: {
    flex: 1,
    fontSize: 16,
    fontFamily: Typography.body,
    color: Colors.text,
    marginRight: Spacing.sm,
  },
  placeholder: {
    color: Colors.textSubtle,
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
  // ─── Modal ───────────────────────────────────────────────
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(22, 78, 99, 0.35)',
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    shadowColor: Colors.foreground,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 28,
    elevation: 12,
  },
  nativeCalendar: {
    alignSelf: 'stretch',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
  },
  footerLinks: {
    flexDirection: 'row',
  },
  footerLink: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  footerLinkText: {
    fontSize: 14,
    fontFamily: Typography.bodyMedium,
    color: Colors.textMuted,
  },
  doneButton: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: Spacing.lg,
  },
  doneButtonPressed: {
    opacity: 0.85,
  },
  doneText: {
    fontSize: 14,
    fontFamily: Typography.headingSemiBold,
    color: Colors.primaryForeground,
  },
});
