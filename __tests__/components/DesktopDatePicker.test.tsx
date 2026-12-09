import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import '@/i18n';
import { DatePickerInput } from '@/components/ui/DatePickerInput';

// Web no computador: o DatePickerInput vira um campo digitável com o calendário em
// popover. Forçamos "computador" pelo hook (no jest não há mouse nem tela larga).
const mockDesktop = { current: true };
jest.mock('@/hooks/useDesktopWeb', () => ({
  useDesktopWeb: () => mockDesktop.current,
}));
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
}));

const original = Platform.OS;
beforeEach(() => {
  mockDesktop.current = true;
  Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
});
afterEach(() => {
  Object.defineProperty(Platform, 'OS', { value: original, configurable: true });
});

function render(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | null = null;
  act(() => {
    tree = create(element);
  });
  if (!tree) throw new Error('não renderizou');
  return tree;
}

function setup(props: Partial<React.ComponentProps<typeof DatePickerInput>> = {}) {
  const onChange = jest.fn();
  const tree = render(
    <DatePickerInput label="Data de nascimento" value="" onChange={onChange} {...props} />,
  );
  return { tree, onChange };
}

function input(tree: ReactTestRenderer) {
  return tree.root.find(
    (n) => n.props.accessibilityLabel === 'Data de nascimento' && typeof n.props.onChangeText === 'function',
  );
}

function type(tree: ReactTestRenderer, text: string) {
  act(() => input(tree).props.onChangeText(text));
}

function openWithIcon(tree: ReactTestRenderer) {
  const icon = tree.root.find(
    (n) => n.props.accessibilityLabel === 'Abrir calendário' && typeof n.props.onPress === 'function',
  );
  act(() => icon.props.onPress());
}

function isOpen(tree: ReactTestRenderer): boolean {
  return tree.root.findAll((n) => n.props.testID === 'desktop-date-popover').length > 0;
}

function day(tree: ReactTestRenderer, label: string) {
  return tree.root.find(
    (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
  );
}

function texts(tree: ReactTestRenderer): string[] {
  return tree.root
    .findAll((n) => String(n.type) === 'Text')
    .flatMap((n) => n.children.filter((c): c is string => typeof c === 'string'));
}

function select(tree: ReactTestRenderer, label: string) {
  return tree.root.find((n) => n.type === 'select' && n.props['aria-label'] === label);
}

function gridKey(tree: ReactTestRenderer, key: string, shiftKey = false) {
  const grid = tree.root.find(
    (n) => n.props.testID === 'desktop-calendar-grid' && typeof n.props.onKeyDown === 'function',
  );
  act(() => grid.props.onKeyDown({ key, shiftKey, preventDefault: () => undefined }));
}

describe('DatePickerInput na web, no computador', () => {
  it('digitar só os números põe os traços e grava a data em AAAA-MM-DD', () => {
    const { tree, onChange } = setup();
    type(tree, '1705');
    expect(input(tree).props.value).toBe('17-05');
    expect(onChange).not.toHaveBeenCalled();
    type(tree, '17051990');
    expect(input(tree).props.value).toBe('17-05-1990');
    expect(onChange).toHaveBeenCalledWith('1990-05-17');
  });

  it('data que não existe ou depois do máximo mostra erro e não grava', () => {
    const { tree, onChange } = setup({ maximumDate: '2026-12-08' });
    type(tree, '31022026');
    expect(texts(tree)).toContain('Essa data não existe.');
    type(tree, '01012027');
    expect(texts(tree)).toContain('A data não pode ser depois de 08-12-2026.');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('apagar o texto limpa a data', () => {
    const { tree, onChange } = setup({ value: '1990-05-17' });
    expect(input(tree).props.value).toBe('17-05-1990');
    type(tree, '');
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('o ícone abre o popover com mês e ano em listas e os dias vizinhos', () => {
    const { tree } = setup({ value: '2026-12-01' });
    expect(isOpen(tree)).toBe(false);
    openWithIcon(tree);
    expect(isOpen(tree)).toBe(true);
    expect(select(tree, 'Mês').props.value).toBe(11);
    expect(select(tree, 'Ano').props.value).toBe(2026);
    // Dezembro de 2026 começa numa terça: 29 e 30 de novembro aparecem em cinza.
    expect(day(tree, '29-11-2026')).toBeTruthy();
    expect(day(tree, '09-01-2027')).toBeTruthy();
  });

  it('um clique no dia já grava e fecha (sem "Concluir")', () => {
    const { tree, onChange } = setup({ value: '2026-12-01' });
    openWithIcon(tree);
    act(() => day(tree, '20-12-2026').props.onPress());
    expect(onChange).toHaveBeenCalledWith('2026-12-20');
    expect(isOpen(tree)).toBe(false);
    expect(texts(tree)).not.toContain('Concluir');
  });

  it('trocar o ano na lista leva para aquele ano, mantendo dia e mês', () => {
    const { tree } = setup({ value: '1990-05-17', maximumDate: '2026-12-08' });
    openWithIcon(tree);
    act(() => select(tree, 'Ano').props.onChange({ target: { value: '1985' } }));
    expect(select(tree, 'Ano').props.value).toBe(1985);
    expect(select(tree, 'Mês').props.value).toBe(4);
    // Anos depois do máximo não aparecem na lista.
    const years = select(tree, 'Ano').findAll((n) => n.type === 'option').map((o) => o.props.value);
    expect(years[0]).toBe(2026);
    expect(years).not.toContain(2027);
  });

  it('dias depois do máximo ficam bloqueados', () => {
    const { tree } = setup({ value: '2026-12-01', maximumDate: '2026-12-05' });
    openWithIcon(tree);
    expect(day(tree, '06-12-2026').props.disabled).toBe(true);
    expect(day(tree, '05-12-2026').props.disabled).toBe(false);
  });

  it('teclado: setas e Page Up andam, Enter escolhe e fecha', () => {
    const { tree, onChange } = setup({ value: '2026-12-01' });
    openWithIcon(tree);
    gridKey(tree, 'ArrowRight');
    gridKey(tree, 'ArrowDown');
    gridKey(tree, 'PageUp');
    expect(select(tree, 'Mês').props.value).toBe(10);
    gridKey(tree, 'Enter');
    expect(onChange).toHaveBeenCalledWith('2026-11-09');
    expect(isOpen(tree)).toBe(false);
  });

  it('Shift+Page Up volta um ano', () => {
    const { tree } = setup({ value: '2026-12-01' });
    openWithIcon(tree);
    gridKey(tree, 'PageUp', true);
    expect(select(tree, 'Ano').props.value).toBe(2025);
  });

  it('"Hoje" respeita o limite e "Limpar" apaga', () => {
    const { tree, onChange } = setup({ value: '1990-05-17', maximumDate: '2000-01-01' });
    openWithIcon(tree);
    const hoje = tree.root.find(
      (n) =>
        typeof n.props.onPress === 'function' &&
        n.findAll((c) => c.children?.includes?.('Hoje') ?? false).length > 0,
    );
    expect(hoje.props.disabled).toBe(true);
    const limpar = tree.root.find(
      (n) =>
        typeof n.props.onPress === 'function' &&
        n.findAll((c) => c.children?.includes?.('Limpar') ?? false).length > 0,
    );
    act(() => limpar.props.onPress());
    expect(onChange).toHaveBeenCalledWith('');
  });
});

describe('DatePickerInput na web, no celular', () => {
  it('sem mouse ou com tela estreita volta ao calendário estilo iPhone (botão, não campo digitável)', () => {
    mockDesktop.current = false;
    const { tree } = setup();
    expect(
      tree.root.findAll((n) => typeof n.props.onChangeText === 'function'),
    ).toHaveLength(0);
    act(() =>
      tree.root
        .find((n) => n.props.accessibilityLabel === 'Data de nascimento' && typeof n.props.onPress === 'function')
        .props.onPress(),
    );
    expect(texts(tree)).toContain('Concluir');
  });
});
