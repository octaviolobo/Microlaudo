import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing, Typography, TouchTarget } from '@/constants/theme';

type ChipOption<V extends string> = { value: V; label: string };

type BaseProps<V extends string> = {
  label?: string;
  options: ChipOption<V>[];
  disabled?: boolean;
  // Valores destacados como sugestão (ex.: atalhos indicados pela ficha).
  highlighted?: V[];
};

type SingleProps<V extends string> = BaseProps<V> & {
  multiple?: false;
  value: V | null;
  // Tocar de novo no chip marcado desmarca (volta a "não informado").
  onChange: (value: V | null) => void;
};

type MultipleProps<V extends string> = BaseProps<V> & {
  multiple: true;
  value: V[];
  onChange: (value: V[]) => void;
};

// Grupo de chips para escolhas curtas da ficha. Single: um valor ou nenhum.
// Multiple: vários valores, na ordem das opções.
export function ChipGroup<V extends string>(props: SingleProps<V> | MultipleProps<V>) {
  const { label, options, disabled = false, highlighted = [] } = props;

  function isSelected(v: V): boolean {
    return props.multiple ? props.value.includes(v) : props.value === v;
  }

  function toggle(v: V) {
    if (disabled) return;
    if (props.multiple) {
      const next = isSelected(v) ? props.value.filter((x) => x !== v) : [...props.value, v];
      props.onChange(options.map((o) => o.value).filter((x) => next.includes(x)));
    } else {
      props.onChange(isSelected(v) ? null : v);
    }
  }

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        {options.map((o) => {
          const selected = isSelected(o.value);
          const suggested = !selected && highlighted.includes(o.value);
          return (
            <Pressable
              key={o.value}
              onPress={() => toggle(o.value)}
              accessibilityRole={props.multiple ? 'checkbox' : 'radio'}
              accessibilityState={{ checked: selected, disabled }}
              // RN Web ignora accessibilityState; os aria-* chegam ao leitor de tela na web.
              aria-checked={selected}
              aria-disabled={disabled}
              accessibilityLabel={o.label}
              style={({ pressed }) => [
                styles.chip,
                selected && styles.chipSelected,
                suggested && styles.chipSuggested,
                pressed && !disabled && styles.pressed,
                disabled && styles.disabled,
              ]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default ChipGroup;

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: Spacing.md,
  },
  label: {
    fontSize: 14,
    fontFamily: Typography.bodyMedium,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.surface,
  },
  chipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipSuggested: {
    borderColor: Colors.primary,
    borderStyle: 'dashed',
    backgroundColor: Colors.background,
  },
  chipText: {
    fontSize: 14,
    fontFamily: Typography.body,
    color: Colors.text,
  },
  chipTextSelected: {
    color: Colors.primaryForeground,
    fontFamily: Typography.bodyMedium,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.5,
  },
});
