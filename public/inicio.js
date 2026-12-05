/* eslint-env browser */
// Página inicial pública (site/index.html, publicada como dist/index.html).

// Origem do cadastro: guarda no localStorage as utm_* do link (primeiro toque,
// sem sobrescrever) para o app gravá-las na conta ao cadastrar. Só estas 4
// chaves; fbclid e outros identificadores são ignorados. Mesmas regras de
// src/lib/utm.ts. Roda antes do redirecionamento abaixo.
const mlUtm = (function () {
  const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  const STORAGE_KEY = 'ml_utm_v1';

  function clean(value) {
    if (typeof value !== 'string') return '';
    // eslint-disable-next-line no-control-regex
    return value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 100);
  }

  function pick(get) {
    const utm = {};
    let any = false;
    KEYS.forEach(function (key) {
      const value = clean(get(key));
      if (value) {
        utm[key] = value;
        any = true;
      }
    });
    return any ? utm : null;
  }

  let stored = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') stored = pick(function (k) { return parsed[k]; });
    if (!stored) {
      const params = new URLSearchParams(location.search);
      stored = pick(function (k) { return params.get(k); });
      if (stored) localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    }
  } catch (e) {
    // localStorage bloqueado: segue sem origem.
  }

  // Põe as utm_* guardadas na URL (se ela ainda não tiver nenhuma), para que
  // sobrevivam à troca para o Safari/Chrome, onde o localStorage é outro.
  function withUtm(url) {
    if (!stored) return url;
    try {
      const u = new URL(url, location.href);
      if (KEYS.some(function (k) { return u.searchParams.has(k); })) return u.toString();
      KEYS.forEach(function (k) { if (stored[k]) u.searchParams.set(k, stored[k]); });
      return u.toString();
    } catch (e) {
      return url;
    }
  }

  function decorateLinks() {
    if (!stored) return;
    const links = document.querySelectorAll('a[href^="/register"], a[href^="/login"]');
    for (let i = 0; i < links.length; i++) {
      const u = new URL(withUtm(links[i].getAttribute('href')), location.href);
      links[i].setAttribute('href', u.pathname + u.search + u.hash);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorateLinks);
  else decorateLinks();

  return { withUtm: withUtm };
})();

// Quem já tem sessão salva, ou está voltando de um login com Google ou
// do link de confirmação de e-mail (?code=... no fluxo PKCE), vai direto para o
// app. O /home carrega o app, o supabase-js troca o código pela sessão
// (detectSessionInUrl) e, sem sessão, o (tabs)/_layout manda para o /login.
// Arquivo externo porque a CSP não permite script inline (public/_headers).
(function () {
  let search = location.search;
  let hash = location.hash;
  let authReturn =
    /[?&](code|error|error_description|token_hash)=/.test(search) ||
    /(access_token|error_description)=/.test(hash);

  let hasSession = false;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      if (/^sb-.+-auth-token$/.test(localStorage.key(i) || '')) {
        hasSession = true;
        break;
      }
    }
  } catch (e) {
    // localStorage bloqueado (aba anônima restrita): mostra a página inicial.
  }

  if (authReturn || hasSession) location.replace('/home' + search + hash);
})();

// Navegador interno do Instagram/Facebook/TikTok/LinkedIn (quem toca no link da
// bio): mostra no topo um aviso para abrir no Safari/Chrome, onde o login com
// Google funciona e a sessão fica salva. Mesma lógica de src/lib/inAppBrowser.ts.
(function () {
  const ua = navigator.userAgent;
  const apps = [
    ['Instagram', /Instagram/i],
    ['Facebook', /FBAN|FBAV|FB_IAB|FBIOS|Messenger/i],
    ['TikTok', /musical_ly|BytedanceWebview|TikTok/i],
    ['LinkedIn', /LinkedInApp/i],
  ];
  const match = apps.find(function (a) { return a[1].test(ua); });
  if (!match) return;

  const ios = /iPhone|iPad|iPod/i.test(ua);
  const android = /Android/i.test(ua);
  const url = mlUtm.withUtm(location.href);
  const target = new URL(url);
  let external = null;
  if (android) {
    external = 'intent://' + target.host + target.pathname + target.search +
      '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' +
      encodeURIComponent(url) + ';end';
  } else if (ios) {
    external = 'x-safari-' + url;
  }

  function show() {
    const box = document.createElement('div');
    box.className = 'iab';
    box.setAttribute('role', 'alert');
    const title = document.createElement('strong');
    title.textContent = 'Abra no navegador para usar o MicroLaudo';
    const body = document.createElement('p');
    body.textContent = 'Você está no navegador interno do ' + match[0] +
      '. Aqui o login com o Google pode falhar e a sua conta não fica salva.';
    box.appendChild(title);
    box.appendChild(body);
    if (external) {
      const btn = document.createElement('a');
      btn.className = 'btn btn-primary';
      btn.href = external;
      btn.textContent = ios ? 'Abrir no Safari' : 'Abrir no Chrome';
      box.appendChild(btn);
    }
    const steps = document.createElement('p');
    steps.className = 'iab-steps';
    steps.textContent = 'Se não abrir, toque nos três pontinhos (··· ou ⋮) no canto da tela e escolha "Abrir no navegador".';
    box.appendChild(steps);
    document.body.insertBefore(box, document.body.firstChild);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
  else show();
})();
