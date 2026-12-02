import {
  ACCESSORY_FLORAS,
  AMOUNTS,
  COLLECTION_SITES,
  COMPLAINTS,
  CYCLE_PHASES,
  CYTOLYSIS_LEVELS,
  FUNGAL_FORMS,
  HORMONAL_STATUSES,
  HORMONE_USES,
  LACTOBACILLARY_GRADES,
  LEUKOCYTE_COUNTS,
  OTHER_ELEMENTS,
  PARABASAL_PROPORTIONS,
  PHOTO_STAINS,
  SAMPLE_ADEQUACIES,
  TOXIC_LEUKOCYTES,
  optionLabel,
} from '@/constants/microscopy-options';

import type { CibleyResult } from './cibley';
import type { DondersClassification, DondersResult } from './donders';
import type { TextStyle, PhotoStain } from '@/constants/microscopy-options';
import type { MicroscopyClinicalContext, MicroscopyDetailedFindings } from '@/types/microscopy';

// Textos da ficha completa da microscopia: avaliação gerada a partir dos achados
// detalhados, linhas do contexto clínico e resultados de Donders e Cibley para o PDF.
// Tudo é sugestão: o médico edita o texto antes de finalizar, e o texto aprovado é o que
// vai para o laudo (reports.microscopic_description).

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function sentence(text: string): string {
  const t = text.trim();
  if (!t) return '';
  return capitalize(/[.!?]$/.test(t) ? t : `${t}.`);
}

// "a", "a e b", "a, b e c"
export function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

// Frases da avaliação, na ordem de leitura da lâmina. Vazio = nada detalhado preenchido.
export function generateEvaluationSentences(f: MicroscopyDetailedFindings): string[] {
  const out: string[] = [];

  const adequacy = optionLabel(SAMPLE_ADEQUACIES, f.sample_adequacy);
  if (adequacy) out.push(sentence(adequacy));

  const grade = optionLabel(LACTOBACILLARY_GRADES, f.lactobacillary_grade);
  if (grade) out.push(sentence(grade));

  const cellParts: string[] = [];
  const superficial = optionLabel(AMOUNTS, f.superficial_cells);
  const intermediate = optionLabel(AMOUNTS, f.intermediate_cells);
  if (superficial) cellParts.push(`superficiais ${superficial}`);
  if (intermediate) cellParts.push(`intermediárias ${intermediate}`);
  if (cellParts.length) out.push(sentence(`Células epiteliais: ${joinPt(cellParts)}`));

  const parabasal = optionLabel(PARABASAL_PROPORTIONS, f.parabasal_cells);
  if (parabasal) out.push(sentence(parabasal));

  const cytolysis = optionLabel(CYTOLYSIS_LEVELS, f.cytolysis);
  if (cytolysis) out.push(sentence(cytolysis));

  const flora = optionLabel(ACCESSORY_FLORAS, f.accessory_flora);
  if (flora) {
    const amount = f.accessory_flora !== 'ausente' && f.accessory_flora_amount ? ` (quantidade ${f.accessory_flora_amount})` : '';
    out.push(sentence(`${flora}${amount}`));
  }

  const leukocytes = optionLabel(LEUKOCYTE_COUNTS, f.leukocyte_count);
  if (leukocytes) out.push(sentence(leukocytes));

  const toxic = optionLabel(TOXIC_LEUKOCYTES, f.toxic_leukocytes);
  if (toxic) out.push(sentence(toxic));

  if (f.fungal_forms.length) {
    const forms = f.fungal_forms.map((v) => optionLabel(FUNGAL_FORMS, v) ?? v);
    out.push(sentence(`Elementos fúngicos: ${joinPt(forms)}`));
  }

  if (f.other_elements.length) {
    const others = f.other_elements.map((v) => optionLabel(OTHER_ELEMENTS, v) ?? v);
    out.push(sentence(`Presença de ${joinPt(others)}`));
  }

  if (f.notes.trim()) out.push(sentence(f.notes));

  return out;
}

// Texto pronto para o campo "Descrição dos achados". `null` quando não há achado
// detalhado: a tela continua com a descrição padrão de antes (Nugent + Amsel).
export function generateEvaluationText(f: MicroscopyDetailedFindings, style: TextStyle): string | null {
  const sentences = generateEvaluationSentences(f);
  if (!sentences.length) return null;
  return style === 'topicos' ? sentences.map((s) => `• ${s}`).join('\n') : sentences.join(' ');
}

// ─── Contexto clínico (PDF) ───────────────────────────────────────

export type ContextLine = { label: string; value: string };

export function clinicalContextLines(c: MicroscopyClinicalContext): ContextLine[] {
  const lines: ContextLine[] = [];

  const complaints = c.complaints.map((v) => optionLabel(COMPLAINTS, v) ?? v);
  const notes = c.complaint_notes.trim();
  if (complaints.length || notes) {
    const value = [complaints.length ? capitalize(joinPt(complaints)) : '', notes].filter(Boolean).join('. ');
    lines.push({ label: 'Queixa', value });
  }

  const site = optionLabel(COLLECTION_SITES, c.collection_site);
  if (site) lines.push({ label: 'Coleta', value: capitalize(site) });

  const hormonalParts = [
    optionLabel(HORMONAL_STATUSES, c.hormonal_status),
    c.hormonal_status === 'menacme' ? optionLabel(CYCLE_PHASES, c.cycle_phase) : null,
    optionLabel(HORMONE_USES, c.hormone_use),
  ].filter((p): p is string => Boolean(p));
  if (hormonalParts.length) lines.push({ label: 'Contexto hormonal', value: capitalize(hormonalParts.join(', ')) });

  return lines;
}

// ─── Escores complementares (tela e PDF) ──────────────────────────

export const DONDERS_CLASSIFICATION_TEXT: Record<DondersClassification, string> = {
  none: 'sem sinais de vaginite aeróbia',
  light: 'achados compatíveis com vaginite aeróbia leve',
  moderate: 'achados compatíveis com vaginite aeróbia moderada',
  severe: 'achados compatíveis com vaginite aeróbia grave',
};

export function dondersResultText(r: DondersResult): string {
  return `Escore de vaginite aeróbia (Donders): ${r.score}/10 — ${DONDERS_CLASSIFICATION_TEXT[r.classification]}`;
}

export function cibleyResultText(r: CibleyResult): string {
  const base = `${r.metCount} de ${r.total} critérios de Cibley & Cibley presentes`;
  return r.compatible ? `${base} — achados compatíveis com vaginose citolítica` : base;
}

// ─── Fotos (PDF) ──────────────────────────────────────────────────

export function photoCaption(index: number, stain: PhotoStain | null | undefined): string {
  const label = optionLabel(PHOTO_STAINS, stain);
  return label ? `Campo ${index} — ${label}` : `Campo ${index}`;
}
