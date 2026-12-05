import { describe, expect, it } from '@jest/globals';

import { buildExternalBrowserUrl } from '@/lib/inAppBrowser';
import {
  appendUtmToUrl,
  captureUtm,
  clearStoredUtm,
  extractUtm,
  hasUtm,
  parseUtm,
  readStoredUtm,
  UTM_STORAGE_KEY,
} from '@/lib/utm';

import type { KeyValueStorage } from '@/lib/utm';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

// Link da bio do Instagram (fictício): o Instagram acrescenta fbclid sozinho.
const BIO_SEARCH =
  '?utm_source=instagram&utm_medium=social&utm_campaign=lancamento&utm_content=link_in_bio&fbclid=PAZXh0bgNhZW0CMTEAAabc';

describe('extractUtm', () => {
  it('pega só as 4 utm_* e ignora fbclid e outros parâmetros', () => {
    expect(extractUtm(BIO_SEARCH)).toEqual({
      utm_source: 'instagram',
      utm_medium: 'social',
      utm_campaign: 'lancamento',
      utm_content: 'link_in_bio',
    });
    expect(extractUtm('?fbclid=abc&gclid=def&utm_term=x&email=a@b.com')).toEqual({});
  });

  it('limpa espaços e caracteres de controle, corta em 100 e descarta vazios', () => {
    expect(extractUtm('?utm_source=%20insta%0Agram%20&utm_medium=&utm_campaign=' + 'a'.repeat(300))).toEqual({
      utm_source: 'instagram',
      utm_campaign: 'a'.repeat(100),
    });
  });

  it('sem query: vazio', () => {
    expect(extractUtm('')).toEqual({});
  });
});

describe('parseUtm / hasUtm', () => {
  it('lê só as chaves conhecidas, em texto', () => {
    expect(parseUtm({ utm_source: 'instagram', utm_medium: 3, full_name: 'Dra. Teste' })).toEqual({
      utm_source: 'instagram',
    });
    expect(parseUtm(null)).toEqual({});
    expect(parseUtm(['instagram'])).toEqual({});
  });

  it('hasUtm diz se o metadata já tem origem', () => {
    expect(hasUtm({ full_name: 'Dra. Teste', utm_source: 'instagram' })).toBe(true);
    expect(hasUtm({ full_name: 'Dra. Teste' })).toBe(false);
    expect(hasUtm(undefined)).toBe(false);
  });
});

describe('captureUtm (primeiro toque)', () => {
  it('guarda as utm_* da primeira visita, sem fbclid', () => {
    const storage = memoryStorage();
    captureUtm(BIO_SEARCH, storage);
    expect(JSON.parse(storage.data[UTM_STORAGE_KEY])).toEqual({
      utm_source: 'instagram',
      utm_medium: 'social',
      utm_campaign: 'lancamento',
      utm_content: 'link_in_bio',
    });
    expect(storage.data[UTM_STORAGE_KEY]).not.toContain('fbclid');
  });

  it('não sobrescreve a origem já guardada', () => {
    const storage = memoryStorage();
    captureUtm('?utm_source=instagram', storage);
    captureUtm('?utm_source=whatsapp&utm_campaign=grupo', storage);
    expect(readStoredUtm(storage)).toEqual({ utm_source: 'instagram' });
  });

  it('visita sem utm_* não grava nada', () => {
    const storage = memoryStorage();
    expect(captureUtm('?fbclid=abc', storage)).toEqual({});
    expect(storage.data).toEqual({});
  });

  it('valor salvo corrompido é ignorado e substituído', () => {
    const storage = memoryStorage({ [UTM_STORAGE_KEY]: '{quebrado' });
    expect(readStoredUtm(storage)).toEqual({});
    captureUtm('?utm_source=instagram', storage);
    expect(readStoredUtm(storage)).toEqual({ utm_source: 'instagram' });
  });

  it('clearStoredUtm apaga depois do cadastro', () => {
    const storage = memoryStorage();
    captureUtm('?utm_source=instagram', storage);
    clearStoredUtm(storage);
    expect(readStoredUtm(storage)).toEqual({});
  });
});

describe('appendUtmToUrl + "Abrir no navegador"', () => {
  const utm = { utm_source: 'instagram', utm_content: 'link_in_bio' };

  it('põe as utm_* guardadas na URL atual', () => {
    expect(appendUtmToUrl('https://microlaudo.com/register', utm)).toBe(
      'https://microlaudo.com/register?utm_source=instagram&utm_content=link_in_bio',
    );
  });

  it('não mexe numa URL que já tem utm_* nem sem nada guardado', () => {
    const url = 'https://microlaudo.com/register?utm_source=whatsapp';
    expect(appendUtmToUrl(url, utm)).toBe(url);
    expect(appendUtmToUrl('https://microlaudo.com/login', {})).toBe('https://microlaudo.com/login');
    expect(appendUtmToUrl('não é url', utm)).toBe('não é url');
  });

  it('iOS (Safari) e Android (Chrome) recebem a URL com as utm_*', () => {
    const url = appendUtmToUrl('https://microlaudo.com/register', utm);
    expect(buildExternalBrowserUrl(url, 'ios')).toBe(
      'x-safari-https://microlaudo.com/register?utm_source=instagram&utm_content=link_in_bio',
    );
    const android = buildExternalBrowserUrl(url, 'android');
    expect(android).toContain('intent://microlaudo.com/register?utm_source=instagram&utm_content=link_in_bio#Intent;');
    expect(android).toContain(`S.browser_fallback_url=${encodeURIComponent(url)};`);
  });
});
