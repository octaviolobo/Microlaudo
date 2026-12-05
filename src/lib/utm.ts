import { Platform } from 'react-native';

// Origem do cadastro: os parâmetros de campanha (utm_*) do link por onde o médico
// chegou, guardados no aparelho até ele criar a conta e então gravados no
// user_metadata da conta (auth.users.raw_user_meta_data). Sem migration e sem
// ferramenta de terceiros. Só estas 4 chaves; fbclid, gclid e qualquer outro
// identificador da URL são ignorados de propósito.
// O mesmo filtro existe em public/inicio.js (página inicial, fora do bundle do app).
export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const;
export type UtmKey = (typeof UTM_KEYS)[number];
export type Utm = Partial<Record<UtmKey, string>>;

export const UTM_STORAGE_KEY = 'ml_utm_v1';
export const UTM_MAX_LENGTH = 100;

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

function cleanValue(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(CONTROL_CHARS, '').trim().slice(0, UTM_MAX_LENGTH);
  return cleaned || null;
}

function hasKeys(utm: Utm): boolean {
  return Object.keys(utm).length > 0;
}

/** Lê só as chaves utm_* conhecidas de um objeto qualquer (JSON salvo, metadata). */
export function parseUtm(value: unknown): Utm {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const utm: Utm = {};
  for (const key of UTM_KEYS) {
    const cleaned = cleanValue(source[key]);
    if (cleaned) utm[key] = cleaned;
  }
  return utm;
}

/** Extrai as utm_* da query string (ex.: location.search). */
export function extractUtm(search: string): Utm {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return {};
  }
  const raw: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key);
    if (value !== null) raw[key] = value;
  }
  return parseUtm(raw);
}

export function readStoredUtm(storage: KeyValueStorage): Utm {
  try {
    const raw = storage.getItem(UTM_STORAGE_KEY);
    return raw ? parseUtm(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

/**
 * Primeiro toque: guarda as utm_* da URL só se ainda não houver nenhuma salva.
 * Devolve o que ficou guardado.
 */
export function captureUtm(search: string, storage: KeyValueStorage): Utm {
  const stored = readStoredUtm(storage);
  if (hasKeys(stored)) return stored;
  const utm = extractUtm(search);
  if (!hasKeys(utm)) return {};
  try {
    storage.setItem(UTM_STORAGE_KEY, JSON.stringify(utm));
  } catch {
    // Armazenamento cheio ou bloqueado: segue sem origem.
  }
  return utm;
}

export function clearStoredUtm(storage: KeyValueStorage): void {
  try {
    storage.removeItem(UTM_STORAGE_KEY);
  } catch {
    // Nada a fazer.
  }
}

export function hasUtm(metadata: unknown): boolean {
  return hasKeys(parseUtm(metadata));
}

/**
 * Põe as utm_* guardadas na URL, para que sobrevivam à troca de navegador
 * ("Abrir no navegador" sai do Instagram e o localStorage fica para trás).
 * Não mexe numa URL que já tenha alguma utm_*.
 */
export function appendUtmToUrl(url: string, utm: Utm): string {
  if (!hasKeys(utm)) return url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (UTM_KEYS.some((key) => parsed.searchParams.has(key))) return url;
  for (const key of UTM_KEYS) {
    const value = utm[key];
    if (value) parsed.searchParams.set(key, value);
  }
  return parsed.toString();
}

/** localStorage do navegador; null no app nativo, no build estático ou se bloqueado. */
export function getWebStorage(): KeyValueStorage | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Web: guarda as utm_* da URL atual (quem chega direto em /register?utm_...). */
export function captureUtmFromLocation(): void {
  const storage = getWebStorage();
  if (storage) captureUtm(window.location.search, storage);
}
