import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { SCORE_REFERENCES, type ScoreKey } from '@/constants/score-references';
import { Colors, Spacing, Typography, TouchTarget } from '@/constants/theme';

// "Referência" ao lado de cada escore: mostra a citação da literatura dentro do app.
export function ScoreReference({ score }: { score: ScoreKey }) {
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.toggle}
      >
        <Ionicons name="book-outline" size={16} color={Colors.primary} />
        <Text style={styles.toggleText}>{open ? 'Ocultar referência' : 'Ver referência'}</Text>
      </Pressable>
      {open ? <Text style={styles.reference}>{SCORE_REFERENCES[score]}</Text> : null}
    </View>
  );
}

export default ScoreReference;

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: Spacing.sm,
  },
  toggle: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  toggleText: {
    fontSize: 13,
    fontFamily: Typography.bodyMedium,
    color: Colors.primary,
  },
  reference: {
    fontSize: 12,
    fontFamily: Typography.body,
    color: Colors.textMuted,
    lineHeight: 18,
  },
});
