import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { UTM_STORAGE_KEY } from '@/lib/utm';
import { attachStoredUtmToCurrentUser, signUp } from '@/services/auth';

import type { KeyValueStorage } from '@/lib/utm';

type AuthResult = { data?: unknown; error: unknown };

const mockSignUp = jest.fn<(args: unknown) => Promise<AuthResult>>();
const mockUpdateUser = jest.fn<(args: unknown) => Promise<AuthResult>>();
const mockStorage: { current: (KeyValueStorage & { data: Record<string, string> }) | null } = { current: null };

// babel-jest sobe o jest.mock para antes dos imports.
jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: jest.fn(),
      signUp: (args: unknown) => mockSignUp(args),
      updateUser: (args: unknown) => mockUpdateUser(args),
    },
  },
}));

// No Jest o Platform é nativo; simulamos o localStorage do navegador.
jest.mock('@/lib/utm', () => ({
  ...jest.requireActual<typeof import('@/lib/utm')>('@/lib/utm'),
  getWebStorage: () => mockStorage.current,
}));

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = String(v);
    },
    removeItem: (k: string) => {
      delete data[k];
    },
  };
}

const BIO_UTM = JSON.stringify({ utm_source: 'instagram', utm_content: 'link_in_bio' });

// Dados fictícios (nunca usar dados reais em teste).
const input = {
  email: 'medica.teste@example.com',
  password: 'senha-de-teste-123',
  full_name: 'Dra. Médica Teste',
  crm: '123456/RJ',
};

function sentData(): Record<string, unknown> {
  const args = mockSignUp.mock.calls[0][0] as { options: { data: Record<string, unknown> } };
  return args.options.data;
}

beforeEach(() => {
  mockSignUp.mockReset();
  mockUpdateUser.mockReset();
  mockStorage.current = null;
});

describe('signUp com origem do cadastro', () => {
  it('manda as utm_* guardadas no user_metadata e apaga do aparelho', async () => {
    mockStorage.current = memoryStorage({ [UTM_STORAGE_KEY]: BIO_UTM });
    mockSignUp.mockResolvedValue({ data: { session: null }, error: null });

    await signUp(input);

    expect(sentData()).toEqual({
      full_name: 'Dra. Médica Teste',
      crm: '123456/RJ',
      rqe: null,
      utm_source: 'instagram',
      utm_content: 'link_in_bio',
    });
    expect(mockStorage.current.data[UTM_STORAGE_KEY]).toBeUndefined();
  });

  it('sem origem guardada (ou no app nativo): só os dados de sempre', async () => {
    mockSignUp.mockResolvedValue({ data: { session: null }, error: null });
    await signUp(input);
    expect(sentData()).toEqual({ full_name: 'Dra. Médica Teste', crm: '123456/RJ', rqe: null });
  });

  it('se o cadastro falha, a origem continua guardada para a próxima tentativa', async () => {
    mockStorage.current = memoryStorage({ [UTM_STORAGE_KEY]: BIO_UTM });
    mockSignUp.mockResolvedValue({ data: null, error: { code: 'weak_password', message: 'fraca' } });
    await expect(signUp(input)).rejects.toThrow();
    expect(mockStorage.current.data[UTM_STORAGE_KEY]).toBe(BIO_UTM);
  });
});

describe('attachStoredUtmToCurrentUser (cadastro pelo Google)', () => {
  it('grava as utm_* na conta e apaga do aparelho', async () => {
    mockStorage.current = memoryStorage({ [UTM_STORAGE_KEY]: BIO_UTM });
    mockUpdateUser.mockResolvedValue({ error: null });

    await attachStoredUtmToCurrentUser({ full_name: 'Dra. Médica Teste' });

    expect(mockUpdateUser).toHaveBeenCalledWith({ data: { utm_source: 'instagram', utm_content: 'link_in_bio' } });
    expect(mockStorage.current.data[UTM_STORAGE_KEY]).toBeUndefined();
  });

  it('não sobrescreve uma origem que a conta já tem', async () => {
    mockStorage.current = memoryStorage({ [UTM_STORAGE_KEY]: BIO_UTM });
    await attachStoredUtmToCurrentUser({ utm_source: 'whatsapp' });
    expect(mockUpdateUser).not.toHaveBeenCalled();
    expect(mockStorage.current.data[UTM_STORAGE_KEY]).toBeUndefined();
  });

  it('falha de rede não quebra o cadastro e mantém a origem guardada', async () => {
    mockStorage.current = memoryStorage({ [UTM_STORAGE_KEY]: BIO_UTM });
    mockUpdateUser.mockRejectedValue(new Error('offline'));
    await expect(attachStoredUtmToCurrentUser({})).resolves.toBeUndefined();
    expect(mockStorage.current.data[UTM_STORAGE_KEY]).toBe(BIO_UTM);
  });

  it('sem nada guardado ou no nativo: não chama o Supabase', async () => {
    await attachStoredUtmToCurrentUser({});
    mockStorage.current = memoryStorage();
    await attachStoredUtmToCurrentUser({});
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });
});
