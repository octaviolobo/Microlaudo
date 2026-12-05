import fs from 'fs';
import path from 'path';
import vm from 'vm';

import { describe, expect, it, jest } from '@jest/globals';

// Roda o public/inicio.js de verdade (página inicial, fora do bundle do app) num
// navegador de mentira: localStorage, links e o aviso do navegador interno.
const SOURCE = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'inicio.js'), 'utf8');

type FakeElement = {
  tag: string;
  attrs: Record<string, string>;
  children: FakeElement[];
  href?: string;
  className?: string;
  textContent?: string;
  setAttribute: (k: string, v: string) => void;
  getAttribute: (k: string) => string | null;
  appendChild: (c: FakeElement) => void;
};

function el(tag: string, href?: string): FakeElement {
  const e: FakeElement = {
    tag,
    attrs: href ? { href } : {},
    children: [],
    setAttribute: (k, v) => {
      e.attrs[k] = v;
    },
    getAttribute: (k) => e.attrs[k] ?? null,
    appendChild: (c) => {
      e.children.push(c);
    },
  };
  return e;
}

function run(url: string, opts: { userAgent?: string; stored?: Record<string, string> } = {}) {
  const u = new URL(url);
  const data: Record<string, string> = { ...(opts.stored ?? {}) };
  const links = [el('a', '/register'), el('a', '/login'), el('a', '/register?plano=anual#topo')];
  const inserted: FakeElement[] = [];
  const replace = jest.fn();
  const context = {
    URL,
    URLSearchParams,
    JSON,
    location: {
      href: u.href,
      host: u.host,
      pathname: u.pathname,
      search: u.search,
      hash: u.hash,
      replace,
    },
    localStorage: {
      get length() {
        return Object.keys(data).length;
      },
      key: (i: number) => Object.keys(data)[i] ?? null,
      getItem: (k: string) => (k in data ? data[k] : null),
      setItem: (k: string, v: string) => {
        data[k] = String(v);
      },
    },
    navigator: { userAgent: opts.userAgent ?? 'Mozilla/5.0 (Windows NT 10.0) Chrome/130' },
    document: {
      readyState: 'complete',
      querySelectorAll: () => links,
      createElement: (tag: string) => el(tag),
      body: { firstChild: null, insertBefore: (node: FakeElement) => inserted.push(node) },
      addEventListener: () => undefined,
    },
  };
  vm.runInNewContext(SOURCE, context);
  return { data, links, inserted, replace };
}

const BIO =
  'https://microlaudo.com/?utm_source=instagram&utm_medium=social&utm_content=link_in_bio&fbclid=PAZXh0bgNhZW0abc';
const IG_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Instagram 350.0';
const IG_ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130 Mobile Instagram 350.0';

describe('public/inicio.js — origem do cadastro', () => {
  it('guarda as utm_* (sem fbclid) e leva para os links de cadastro e login', () => {
    const { data, links } = run(BIO);
    expect(JSON.parse(data.ml_utm_v1)).toEqual({
      utm_source: 'instagram',
      utm_medium: 'social',
      utm_content: 'link_in_bio',
    });
    expect(data.ml_utm_v1).not.toContain('fbclid');
    const q = 'utm_source=instagram&utm_medium=social&utm_content=link_in_bio';
    expect(links.map((l) => l.attrs.href)).toEqual([
      `/register?${q}`,
      `/login?${q}`,
      `/register?plano=anual&${q}#topo`,
    ]);
  });

  it('primeiro toque: não troca a origem já guardada', () => {
    const stored = { ml_utm_v1: JSON.stringify({ utm_source: 'whatsapp' }) };
    const { data, links } = run(BIO, { stored });
    expect(JSON.parse(data.ml_utm_v1)).toEqual({ utm_source: 'whatsapp' });
    expect(links[0].attrs.href).toBe('/register?utm_source=whatsapp');
  });

  it('sem utm_* não grava nada e não mexe nos links', () => {
    const { data, links } = run('https://microlaudo.com/?fbclid=abc');
    expect(data).toEqual({});
    expect(links[0].attrs.href).toBe('/register');
  });

  it('o redirecionamento de quem já tem sessão continua igual', () => {
    const { replace } = run(BIO, { stored: { 'sb-proj-auth-token': '{}' } });
    expect(replace).toHaveBeenCalledWith('/home' + new URL(BIO).search);
  });

  it('"Abrir no Safari" (Instagram iOS) leva as utm_*', () => {
    const { inserted } = run('https://microlaudo.com/', {
      userAgent: IG_IOS,
      stored: { ml_utm_v1: JSON.stringify({ utm_source: 'instagram', utm_content: 'link_in_bio' }) },
    });
    const btn = inserted[0].children.find((c) => c.tag === 'a');
    expect(btn?.href).toBe('x-safari-https://microlaudo.com/?utm_source=instagram&utm_content=link_in_bio');
  });

  it('"Abrir no Chrome" (Instagram Android) leva as utm_*', () => {
    const { inserted } = run(BIO, { userAgent: IG_ANDROID });
    const btn = inserted[0].children.find((c) => c.tag === 'a');
    expect(btn?.href).toContain('intent://microlaudo.com/?utm_source=instagram&utm_medium=social');
    expect(btn?.href).toContain('utm_content=link_in_bio');
  });
});
