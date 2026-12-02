import type { FindingLevel } from '@/types/report';
import type { CibleyCriteria, MicroscopyContent } from '@/types/microscopy';

// Critérios de Cibley & Cibley para vaginose citolítica (Cibley LJ, Cibley LJ.
// Am J Obstet Gynecol 1991;165:1245-9):
//   1. pH vaginal entre 3,5 e 4,5
//   2. aumento do número de lactobacilos
//   3. evidência de citólise (núcleos desnudos, restos citoplasmáticos)
//   4. escassez de leucócitos
//   5. ausência de Trichomonas, Gardnerella (clue cells) e Candida
//   6. corrimento
// Todos presentes = achados compatíveis com vaginose citolítica.

export type CibleyCriterion = keyof CibleyCriteria;

export const CIBLEY_CRITERIA: CibleyCriterion[] = [
  'ph_35_45',
  'increased_lactobacilli',
  'cytolysis',
  'few_leukocytes',
  'no_pathogens',
  'discharge',
];

export type CibleyResult = {
  metCount: number;
  evaluatedCount: number;
  total: number;
  // Todos os seis critérios presentes.
  compatible: boolean;
};

export function evaluateCibley(criteria: CibleyCriteria): CibleyResult {
  const values = CIBLEY_CRITERIA.map((c) => criteria[c]);
  const metCount = values.filter((v) => v === true).length;
  const evaluatedCount = values.filter((v) => v !== null).length;
  return { metCount, evaluatedCount, total: CIBLEY_CRITERIA.length, compatible: metCount === CIBLEY_CRITERIA.length };
}

// Dados da ficha usados na sugestão (colunas tipadas + content).
export type CibleySource = {
  phValue?: number | null;
  lactobacilli?: FindingLevel | null;
  leukocytes?: FindingLevel | null;
  trichomonas?: FindingLevel | null;
  clueCells?: FindingLevel | null;
  fungalElements?: FindingLevel | null;
  content: Pick<MicroscopyContent, 'clinical' | 'findings'>;
};

function present(level: FindingLevel | null | undefined): boolean | null {
  if (!level) return null;
  return level !== 'ausente';
}

// Cada critério sugerido a partir do que já foi preenchido; `null` quando a ficha não
// tem o dado (ex.: pH não informado).
export function suggestCibleyCriteria(src: CibleySource): CibleyCriteria {
  const f = src.content.findings;
  const clinical = src.content.clinical;

  const ph = src.phValue != null && Number.isFinite(src.phValue) ? src.phValue >= 3.5 && src.phValue <= 4.5 : null;

  let increasedLactobacilli: boolean | null = null;
  if (f.lactobacillary_grade) increasedLactobacilli = f.lactobacillary_grade === 'I';
  else if (src.lactobacilli) increasedLactobacilli = src.lactobacilli === 'numerosos';

  const cytolysis = f.cytolysis ? f.cytolysis === 'moderada' || f.cytolysis === 'intensa' : null;

  let fewLeukocytes: boolean | null = null;
  if (f.leukocyte_count) fewLeukocytes = f.leukocyte_count === 'ate_10';
  else if (src.leukocytes) fewLeukocytes = src.leukocytes === 'ausente' || src.leukocytes === 'raros';

  // Ausência de patógenos: só afirma quando os três foram avaliados.
  const trich = present(src.trichomonas);
  const clue = present(src.clueCells);
  const fungi = f.fungal_forms.length > 0 ? true : present(src.fungalElements);
  const noPathogens =
    trich === null || clue === null || fungi === null ? (trich || clue || fungi ? false : null) : !(trich || clue || fungi);

  let discharge: boolean | null = null;
  if (clinical.complaints.includes('corrimento')) discharge = true;
  else if (clinical.complaints.length > 0) discharge = false;

  return {
    ph_35_45: ph,
    increased_lactobacilli: increasedLactobacilli,
    cytolysis,
    few_leukocytes: fewLeukocytes,
    no_pathogens: noPathogens,
    discharge,
  };
}

export function resolveCibleyCriteria(confirmed: CibleyCriteria, suggested: CibleyCriteria): CibleyCriteria {
  const out = { ...confirmed };
  for (const c of CIBLEY_CRITERIA) {
    if (out[c] === null) out[c] = suggested[c];
  }
  return out;
}

export function hasAnyCibleyCriterion(criteria: CibleyCriteria): boolean {
  return CIBLEY_CRITERIA.some((c) => criteria[c] !== null);
}
