/* eslint-env browser */
// Página inicial pública (site/index.html): entrada do hero, revelação ao rolar,
// abas de recursos e demonstração de Amsel. Arquivo externo porque a CSP não
// permite script inline (public/_headers). Fica em /site/ porque a regra WAF
// "Desafiar fora do Brasil" do Cloudflare só libera caminhos públicos listados
// (/site/* entre eles); fora dela o navegador recebe o desafio no lugar do JS.
// Carregado síncrono no <head> só para marcar <html class="js"> antes da pintura; o resto espera o DOM.
document.documentElement.classList.add('js');

document.addEventListener('DOMContentLoaded', () => {
  // Entrada do hero (uma vez).
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('hero').classList.add('ready')));

  // Revelação ao rolar: uma vez por bloco.
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -80px 0px' }) : null;
  document.querySelectorAll('.reveal').forEach((el) => io ? io.observe(el) : el.classList.add('in'));

  // Abas de recursos.
  const tabs = [...document.querySelectorAll('.tab')];
  const shots = [...document.querySelectorAll('.screen img')];
  const select = (tab) => {
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    shots.forEach((s) => s.classList.toggle('on', s.dataset.shot === tab.dataset.shot));
    document.getElementById('screen').setAttribute('aria-labelledby', tab.id);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const next = tabs[(i + d + tabs.length) % tabs.length];
      next.focus(); select(next);
    });
  });
  select(tabs[0]);

  // Demonstração de Amsel.
  const boxes = [...document.querySelectorAll('.crit input')];
  const bars = [...document.querySelectorAll('.meter i')];
  const n = document.getElementById('amsel-n');
  const v = document.getElementById('amsel-v');
  const update = () => {
    const c = boxes.filter((b) => b.checked).length;
    n.textContent = c;
    bars.forEach((b, i) => b.classList.toggle('on', i < c));
    v.innerHTML = c >= 3
      ? 'Sugestivo de vaginose bacteriana<small>≥ 3 critérios positivos. Conclusão editável antes de finalizar.</small>'
      : 'Critérios insuficientes para vaginose bacteriana<small>São necessários 3 de 4 critérios.</small>';
  };
  boxes.forEach((b) => b.addEventListener('change', update));
  update();
});
