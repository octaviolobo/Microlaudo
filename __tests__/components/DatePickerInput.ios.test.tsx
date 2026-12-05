import { describe, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import '@/i18n';
import { DatePickerInput } from '@/components/ui/DatePickerInput';

// No iPhone, o DatePickerInput usa o calendário nativo da Apple (UIDatePicker inline).
// Trocamos o componente nativo por um falso que guarda as props, para conferir o que
// o app passa a ele e simular o toque num dia.
type PickerProps = {
  value: Date;
  display: string;
  mode: string;
  locale?: string;
  themeVariant?: string;
  maximumDate?: Date;
  minimumDate?: Date;
  onChange: (event: { type: string }, date?: Date) => void;
};
const mockPickerProps: { current: PickerProps | null } = { current: null };

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: (props: PickerProps) => {
    mockPickerProps.current = props;
    return null;
  },
}));

function render(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | null = null;
  act(() => {
    tree = create(element);
  });
  if (!tree) throw new Error('não renderizou');
  return tree;
}

function picker(): PickerProps {
  if (!mockPickerProps.current) throw new Error('calendário nativo não abriu');
  return mockPickerProps.current;
}

function ymd(date?: Date): number[] | null {
  return date ? [date.getFullYear(), date.getMonth(), date.getDate()] : null;
}

function pressByLabel(tree: ReactTestRenderer, label: string) {
  const node = tree.root.find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
  act(() => node.props.onPress());
}

function pressByText(tree: ReactTestRenderer, text: string) {
  const node = tree.root.find(
    (n) =>
      typeof n.props.onPress === 'function' &&
      n.findAll((c) => c.children?.includes?.(text) ?? false).length > 0 &&
      n.props.accessibilityRole === 'button',
  );
  act(() => node.props.onPress());
}

describe('DatePickerInput no iPhone', () => {
  it('o teste roda como iOS', () => {
    expect(Platform.OS).toBe('ios');
  });

  it('abre o calendário nativo inline em pt-BR, com a data atual e o limite máximo', () => {
    mockPickerProps.current = null;
    const tree = render(
      <DatePickerInput label="Data de nascimento" value="1990-05-17" onChange={() => undefined} maximumDate="2026-12-05" />,
    );
    pressByLabel(tree, 'Data de nascimento');

    const props = picker();
    expect(props.display).toBe('inline');
    expect(props.mode).toBe('date');
    expect(props.locale).toBe('pt-BR');
    expect(props.themeVariant).toBe('light');
    // Data local, sem deslocamento de fuso: 17/05/1990.
    expect(ymd(props.value)).toEqual([1990, 4, 17]);
    expect(ymd(props.maximumDate)).toEqual([2026, 11, 5]);
  });

  it('tocar num dia e em "Concluir" grava a data; sem "Concluir" não grava', () => {
    const onChange = jest.fn();
    const tree = render(<DatePickerInput label="Data do exame" value="2026-12-01" onChange={onChange} />);
    pressByLabel(tree, 'Data do exame');

    act(() => picker().onChange({ type: 'set' }, new Date(2026, 10, 20)));
    expect(onChange).not.toHaveBeenCalled();

    pressByText(tree, 'Concluir');
    expect(onChange).toHaveBeenCalledWith('2026-11-20');
  });

  it('campo vazio: o calendário mostra hoje (dentro do limite) e "Concluir" grava esse dia', () => {
    const onChange = jest.fn();
    const tree = render(
      <DatePickerInput label="Data de nascimento" value="" onChange={onChange} maximumDate="2000-01-31" />,
    );
    pressByLabel(tree, 'Data de nascimento');
    expect(ymd(picker().value)).toEqual([2000, 0, 31]);

    pressByText(tree, 'Concluir');
    expect(onChange).toHaveBeenCalledWith('2000-01-31');
  });

  it('"Limpar" apaga a data', () => {
    const onChange = jest.fn();
    const tree = render(<DatePickerInput label="Data de nascimento" value="1990-05-17" onChange={onChange} />);
    pressByLabel(tree, 'Data de nascimento');
    pressByText(tree, 'Limpar');
    expect(onChange).toHaveBeenCalledWith('');
  });
});

describe('DatePickerInput fora do iPhone', () => {
  it('Android e web continuam com o calendário próprio (sem o nativo da Apple)', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    try {
      mockPickerProps.current = null;
      const tree = render(<DatePickerInput label="Data do exame" value="2026-12-01" onChange={() => undefined} />);
      pressByLabel(tree, 'Data do exame');
      expect(mockPickerProps.current).toBeNull();
      expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'Selecionar ano').length).toBeGreaterThan(0);
    } finally {
      Object.defineProperty(Platform, 'OS', { value: original, configurable: true });
    }
  });
});
