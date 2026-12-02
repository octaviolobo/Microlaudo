import { DONDERS_CLASSIFICATION_TEXT } from './microscopyText';

import type { CibleyResult } from './cibley';
import type { DondersResult } from './donders';
import type { FindingLevel, NugentClassification } from '@/types/report';

// Atalhos da tela de conclusão: cada um acrescenta uma frase-padrão ao texto, que o
// médico edita. Os textos descrevem achados ("compatíveis com"); não fecham diagnóstico.

export type ConclusionShortcut =
  | 'flora_1'
  | 'flora_2'
  | 'flora_3'
  | 'bacterial_vaginosis'
  | 'aerobic_vaginitis'
  | 'candidiasis'
  | 'cytolytic_vaginosis'
  | 'atrophic_vaginitis'
  | 'trichomoniasis'
  | 'clinical_correlation';

export const CONCLUSION_SHORTCUTS: { key: ConclusionShortcut; label: string }[] = [
  { key: 'flora_1', label: 'Flora I' },
  { key: 'flora_2', label: 'Flora II' },
  { key: 'flora_3', label: 'Flora III' },
  { key: 'bacterial_vaginosis', label: 'Vaginose bacteriana' },
  { key: 'aerobic_vaginitis', label: 'Vaginite aeróbia' },
  { key: 'candidiasis', label: 'Candidíase' },
  { key: 'cytolytic_vaginosis', label: 'Vaginose citolítica' },
  { key: 'atrophic_vaginitis', label: 'Vaginite atrófica' },
  { key: 'trichomoniasis', label: 'Tricomoníase' },
  { key: 'clinical_correlation', label: 'Correlação clínica' },
];

export type ShortcutContext = {
  nugentScore?: number | null;
  nugentClassification?: NugentClassification | null;
  // Critérios de Amsel positivos (0–4); null/undefined = Amsel não preenchido.
  amselPositiveCount?: number | null;
  donders?: DondersResult | null;
  cibley?: CibleyResult | null;
  fungalElements?: FindingLevel | null;
  hasFungalForms?: boolean;
  trichomonas?: FindingLevel | null;
};

function nugentSuffix(ctx: ShortcutContext): string {
  return ctx.nugentScore != null ? ` (escore de Nugent ${ctx.nugentScore}/10)` : '';
}

// Amsel 1983: vaginose bacteriana clínica com 3 ou mais dos 4 critérios.
function amselPositive(ctx: ShortcutContext): boolean {
  return ctx.amselPositiveCount != null && ctx.amselPositiveCount >= 3;
}

// Vaginose bacteriana: cita só o critério que a sustenta. Nugent 7–10 (laboratorial) e/ou
// Amsel ≥ 3 (clínico); Nugent fora da faixa não entra, para o texto não se contradizer.
function bacterialVaginosisBasis(ctx: ShortcutContext): string {
  const parts: string[] = [];
  if (ctx.nugentClassification === 'bacterial_vaginosis' && ctx.nugentScore != null) {
    parts.push(`escore de Nugent ${ctx.nugentScore}/10`);
  }
  if (amselPositive(ctx)) parts.push(`${ctx.amselPositiveCount} de 4 critérios de Amsel`);
  return parts.length ? ` (${parts.join(' e ')})` : '';
}

export function shortcutText(key: ConclusionShortcut, ctx: ShortcutContext = {}): string {
  switch (key) {
    case 'flora_1':
      return `Flora vaginal tipo I, com predomínio de lactobacilos${nugentSuffix(ctx)}, compatível com microbiota vaginal normal.`;
    case 'flora_2':
      return `Flora vaginal tipo II (intermediária), com flora mista${nugentSuffix(ctx)}.`;
    case 'flora_3':
      return `Flora vaginal tipo III, com escassez ou ausência de lactobacilos${nugentSuffix(ctx)}.`;
    case 'bacterial_vaginosis':
      return `Achados compatíveis com vaginose bacteriana${bacterialVaginosisBasis(ctx)}.`;
    case 'aerobic_vaginitis': {
      const d = ctx.donders;
      if (d && d.classification !== 'none') {
        return `${capitalize(DONDERS_CLASSIFICATION_TEXT[d.classification])} (escore de Donders ${d.score}/10).`;
      }
      return 'Achados compatíveis com vaginite aeróbia.';
    }
    case 'candidiasis':
      // Levedura na lâmina também ocorre em colonização assintomática: o diagnóstico de
      // candidíase depende dos sintomas.
      return 'Presença de elementos fúngicos sugestivos de Candida sp.; na presença de sintomas, achados compatíveis com candidíase vulvovaginal.';
    case 'cytolytic_vaginosis':
      return 'Achados compatíveis com vaginose citolítica (critérios de Cibley & Cibley).';
    case 'atrophic_vaginitis':
      return 'Achados de atrofia epitelial (predomínio de células parabasais), compatíveis com vaginite atrófica; correlacionar com o contexto hormonal.';
    case 'trichomoniasis':
      return 'Presença de Trichomonas vaginalis, achados compatíveis com tricomoníase.';
    case 'clinical_correlation':
      return 'Recomenda-se correlação clínica.';
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function present(level: FindingLevel | null | undefined): boolean {
  return Boolean(level) && level !== 'ausente';
}

// Atalhos que a ficha preenchida indica. A tela só os destaca; o médico decide.
export function suggestedShortcuts(ctx: ShortcutContext): ConclusionShortcut[] {
  const out: ConclusionShortcut[] = [];
  if (ctx.nugentClassification === 'normal') out.push('flora_1');
  if (ctx.nugentClassification === 'intermediate') out.push('flora_2');
  if (ctx.nugentClassification === 'bacterial_vaginosis') out.push('flora_3');
  if (ctx.nugentClassification === 'bacterial_vaginosis' || amselPositive(ctx)) out.push('bacterial_vaginosis');
  if (ctx.donders && ctx.donders.classification !== 'none') out.push('aerobic_vaginitis');
  if (present(ctx.fungalElements) || ctx.hasFungalForms) out.push('candidiasis');
  if (ctx.cibley?.compatible) out.push('cytolytic_vaginosis');
  if (present(ctx.trichomonas)) out.push('trichomoniasis');
  return out;
}

// Acrescenta a frase ao texto atual, em linha nova; não repete a mesma frase.
export function appendShortcut(current: string, text: string): string {
  const trimmed = current.trimEnd();
  if (trimmed.includes(text)) return current;
  return trimmed ? `${trimmed}\n${text}` : text;
}
