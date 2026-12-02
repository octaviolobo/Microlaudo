import type { FindingLevel } from '@/types/report';
import type { DondersItems, DondersPoints, MicroscopyDetailedFindings } from '@/types/microscopy';
import type { LactobacillaryGrade } from '@/constants/microscopy-options';

// Escore de vaginite aeróbia (Donders GG et al., BJOG 2002;109:34-43).
// Cinco itens avaliados a fresco (400x), de 0 a 2 pontos cada:
//   - grau lactobacilar: I e IIa = 0; IIb = 1; III = 2
//   - leucócitos: ≤ 10/campo = 0; > 10/campo e ≤ 10 por célula epitelial = 1;
//     > 10 por célula epitelial = 2
//   - leucócitos tóxicos: nenhum ou esporádicos = 0; ≤ 50% = 1; > 50% = 2
//   - flora de fundo: inexpressiva ou citólise = 0; pequenos bacilos (coliformes) = 1;
//     cocos ou cocos em cadeia = 2
//   - células parabasais: nenhuma ou < 1% = 0; ≤ 10% = 1; > 10% = 2
// Total: < 3 sem sinais de vaginite aeróbia; 3–4 leve; 5–6 moderada; > 6 grave.

export type DondersItem = keyof DondersItems;

export const DONDERS_ITEMS: DondersItem[] = [
  'lactobacillary_grade',
  'leukocytes',
  'toxic_leukocytes',
  'background_flora',
  'parabasal_cells',
];

export type DondersClassification = 'none' | 'light' | 'moderate' | 'severe';

export type DondersResult = {
  score: number;
  classification: DondersClassification;
};

export function classifyDondersScore(score: number): DondersClassification {
  if (score >= 7) return 'severe';
  if (score >= 5) return 'moderate';
  if (score >= 3) return 'light';
  return 'none';
}

// Só calcula com os cinco itens preenchidos: escore parcial induziria a erro.
export function calculateDondersScore(items: DondersItems): DondersResult | null {
  const values = DONDERS_ITEMS.map((item) => items[item]);
  if (values.some((v) => v === null)) return null;
  const score = (values as DondersPoints[]).reduce<number>((sum, v) => sum + v, 0);
  return { score, classification: classifyDondersScore(score) };
}

// ─── Sugestão a partir da ficha ───────────────────────────────────

const GRADE_POINTS: Record<LactobacillaryGrade, DondersPoints> = { I: 0, IIa: 0, IIb: 1, III: 2 };

// Quantidades da tabela de achados usadas para sugerir o grau lactobacilar.
export type FloraSource = {
  lactobacilli?: FindingLevel | null;
  cocci?: FindingLevel | null;
  coccobacilliGramPos?: FindingLevel | null;
  coccobacilliGramNeg?: FindingLevel | null;
};

// Grau lactobacilar sugerido quando o médico ainda não marcou o grau nos achados
// detalhados. O grau compara lactobacilos com as outras bactérias, então só sugere quando
// a ficha permite essa comparação sem ambiguidade:
//   - lactobacilos ausentes → III;
//   - lactobacilos numerosos e nenhuma outra bactéria (tabela e flora acessória) → I;
//   - lactobacilos numerosos e outras bactérias só raras ou algumas → IIa.
// O resto (ex.: IIb × III, que dependem do quanto os lactobacilos caíram) fica para o
// médico escolher.
export function suggestLactobacillaryGrade(
  flora: FloraSource,
  findings: Pick<MicroscopyDetailedFindings, 'lactobacillary_grade' | 'accessory_flora'>,
): LactobacillaryGrade | null {
  if (findings.lactobacillary_grade) return findings.lactobacillary_grade;
  if (flora.lactobacilli === 'ausente') return 'III';
  if (flora.lactobacilli !== 'numerosos') return null;

  const others = [flora.cocci, flora.coccobacilliGramPos, flora.coccobacilliGramNeg];
  if (others.some((level) => !level)) return null; // tabela incompleta: não dá para comparar
  if (others.includes('numerosos')) return null;

  const accessory = findings.accessory_flora;
  const noOthers = others.every((level) => level === 'ausente') && (accessory === null || accessory === 'ausente');
  return noOthers ? 'I' : 'IIa';
}

// Itens sugeridos a partir do que já foi preenchido. `null` = a ficha não tem dado
// suficiente para aquele item; o médico escolhe na tela.
export function suggestDondersItems(flora: FloraSource, findings: MicroscopyDetailedFindings): DondersItems {
  const grade = suggestLactobacillaryGrade(flora, findings);

  let backgroundFlora: DondersPoints | null = null;
  if (findings.accessory_flora === 'ausente') backgroundFlora = 0;
  else if (findings.accessory_flora === 'bacilos_coliformes') backgroundFlora = 1;
  else if (findings.accessory_flora === 'cocos') backgroundFlora = 2;
  else if (findings.accessory_flora === null && findings.cytolysis && findings.cytolysis !== 'ausente') {
    backgroundFlora = 0;
  }

  const leukocytes: Record<string, DondersPoints> = { ate_10: 0, acima_10_campo: 1, acima_10_celula: 2 };
  const toxic: Record<string, DondersPoints> = { nenhum: 0, ate_50: 1, acima_50: 2 };
  const parabasal: Record<string, DondersPoints> = { menos_1: 0, ate_10: 1, acima_10: 2 };

  return {
    lactobacillary_grade: grade ? GRADE_POINTS[grade] : null,
    leukocytes: findings.leukocyte_count ? leukocytes[findings.leukocyte_count] : null,
    toxic_leukocytes: findings.toxic_leukocytes ? toxic[findings.toxic_leukocytes] : null,
    background_flora: backgroundFlora,
    parabasal_cells: findings.parabasal_cells ? parabasal[findings.parabasal_cells] : null,
  };
}

// O que o médico confirmou vale sobre a sugestão, item a item.
export function resolveDondersItems(confirmed: DondersItems, suggested: DondersItems): DondersItems {
  const out = { ...confirmed };
  for (const item of DONDERS_ITEMS) {
    if (out[item] === null) out[item] = suggested[item];
  }
  return out;
}

export function hasAnyDondersItem(items: DondersItems): boolean {
  return DONDERS_ITEMS.some((item) => items[item] !== null);
}
