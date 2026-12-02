import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radius, Spacing, Typography, TouchTarget } from '@/constants/theme';

import type { ReactNode } from 'react';

type CollapsibleSectionProps = {
  title: string;
  subtitle?: string;
  initiallyOpen?: boolean;
  children: ReactNode;
};

// Bloco opcional da ficha completa: fechado por padrão, para o fluxo simples continuar
// curto para quem não usa os campos novos.
export function CollapsibleSection({ title, subtitle, initiallyOpen = false, children }: CollapsibleSectionProps) {
  const [open, setOpen] = useState(initiallyOpen);

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.header}
      >
        <View style={styles.headerText}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={Colors.textMuted} />
      </Pressable>
      {open ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
}

export default CollapsibleSection;

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
  },
  header: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontFamily: Typography.headingSemiBold,
    color: Colors.foreground,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: Typography.body,
    color: Colors.textMuted,
    marginTop: 2,
  },
  body: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
});
