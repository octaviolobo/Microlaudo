import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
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
  const node = tree.root.find(
    (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
  );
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
      <DatePickerInput
        label="Data de nascimento"
        value="1990-05-17"
        onChange={() => undefined}
        maximumDate="2026-12-05"
      />,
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
    const tree = render(
      <DatePickerInput label="Data do exame" value="2026-12-01" onChange={onChange} />,
    );
    pressByLabel(tree, 'Data do exame');

    act(() => picker().onChange({ type: 'set' }, new Date(2026, 10, 20)));
    expect(onChange).not.toHaveBeenCalled();

    pressByText(tree, 'Concluir');
    expect(onChange).toHaveBeenCalledWith('2026-11-20');
  });

  it('campo vazio: o calendário mostra hoje (dentro do limite) e "Concluir" grava esse dia', () => {
    const onChange = jest.fn();
    const tree = render(
      <DatePickerInput
        label="Data de nascimento"
        value=""
        onChange={onChange}
        maximumDate="2000-01-31"
      />,
    );
    pressByLabel(tree, 'Data de nascimento');
    expect(ymd(picker().value)).toEqual([2000, 0, 31]);

    pressByText(tree, 'Concluir');
    expect(onChange).toHaveBeenCalledWith('2000-01-31');
  });

  it('"Limpar" apaga a data', () => {
    const onChange = jest.fn();
    const tree = render(
      <DatePickerInput label="Data de nascimento" value="1990-05-17" onChange={onChange} />,
    );
    pressByLabel(tree, 'Data de nascimento');
    pressByText(tree, 'Limpar');
    expect(onChange).toHaveBeenCalledWith('');
  });
});

describe('DatePickerInput na web (calendário igual ao inline do iOS)', () => {
  // O Platform é lido na renderização: trocamos para "web" só neste bloco.
  const original = Platform.OS;
  beforeEach(() => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
  });
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: original, configurable: true });
  });

  function openWeb(props: Partial<React.ComponentProps<typeof DatePickerInput>> = {}) {
    const onChange = jest.fn();
    mockPickerProps.current = null;
    const tree = render(
      <DatePickerInput label="Data do exame" value="2026-12-01" onChange={onChange} {...props} />,
    );
    pressByLabel(tree, props.label ?? 'Data do exame');
    return { tree, onChange };
  }

  function texts(tree: ReactTestRenderer): string[] {
    return tree.root
      .findAll((n) => String(n.type) === 'Text')
      .flatMap((n) => n.children.filter((c): c is string => typeof c === 'string'));
  }

  function byLabel(tree: ReactTestRenderer, label: string) {
    return tree.root.find(
      (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
    );
  }

  function grid(tree: ReactTestRenderer) {
    return tree.root.find(
      (n) => n.props.testID === 'inline-calendar-grid' && typeof n.props.onKeyDown === 'function',
    );
  }

  function key(tree: ReactTestRenderer, name: string) {
    act(() => grid(tree).props.onKeyDown({ key: name, preventDefault: () => undefined }));
  }

  it('não usa o calendário nativo; mostra "mês de ano", setas e dias da semana em pt-BR', () => {
    const { tree } = openWeb();
    expect(mockPickerProps.current).toBeNull();
    const all = texts(tree);
    expect(all).toContain('Dezembro de 2026');
    expect(all).toEqual(expect.arrayContaining(['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']));
    expect(byLabel(tree, 'Mês anterior')).toBeTruthy();
    expect(byLabel(tree, 'Próximo mês')).toBeTruthy();
  });

  it('clique num dia e em "Concluir" grava no formato AAAA-MM-DD', () => {
    const { tree, onChange } = openWeb();
    act(() => byLabel(tree, '20-12-2026').props.onPress());
    expect(onChange).not.toHaveBeenCalled();
    pressByText(tree, 'Concluir');
    expect(onChange).toHaveBeenCalledWith('2026-12-20');
  });

  it('respeita o limite: dias depois do máximo e o mês seguinte ficam bloqueados', () => {
    const { tree } = openWeb({ maximumDate: '2026-12-05' });
    expect(byLabel(tree, '06-12-2026').props.disabled).toBe(true);
    expect(byLabel(tree, '05-12-2026').props.disabled).toBe(false);
    expect(byLabel(tree, 'Próximo mês').props.disabled).toBe(true);
  });

  it('teclado: setas mudam o dia, Page Up muda o mês e Enter conclui', () => {
    const { tree, onChange } = openWeb();
    key(tree, 'ArrowRight');
    key(tree, 'ArrowDown');
    key(tree, 'PageUp');
    expect(texts(tree)).toContain('Novembro de 2026');
    key(tree, 'Enter');
    expect(onChange).toHaveBeenCalledWith('2026-11-09');
  });

  it('teclado não passa do limite máximo', () => {
    const { tree, onChange } = openWeb({ value: '2026-12-04', maximumDate: '2026-12-05' });
    key(tree, 'ArrowDown');
    key(tree, 'Enter');
    expect(onChange).toHaveBeenCalledWith('2026-12-05');
  });

  it('toque em "mês ano" abre as rodas; escolher o ano leva a data junto', () => {
    const { tree, onChange } = openWeb({
      label: 'Data de nascimento',
      value: '1990-05-17',
      maximumDate: '2026-12-05',
    });
    act(() => byLabel(tree, 'Maio de 1990. Escolher mês e ano').props.onPress());
    expect(
      tree.root.findAll((n) => n.props.accessibilityLabel === 'Ano: 1990').length,
    ).toBeGreaterThan(0);
    act(() => byLabel(tree, '1985').props.onPress());
    act(() => byLabel(tree, 'Novembro').props.onPress());
    pressByText(tree, 'Concluir');
    expect(onChange).toHaveBeenCalledWith('1985-11-17');
  });

  it('nas rodas, meses e anos depois do máximo ficam bloqueados', () => {
    const { tree } = openWeb({ maximumDate: '2026-06-15', value: '2026-03-10' });
    act(() => byLabel(tree, 'Março de 2026. Escolher mês e ano').props.onPress());
    expect(byLabel(tree, 'Junho').props.disabled).toBe(false);
    expect(byLabel(tree, 'Julho').props.disabled).toBe(true);
    expect(tree.root.findAll((n) => n.props.accessibilityLabel === '2027')).toHaveLength(0);
  });
});
