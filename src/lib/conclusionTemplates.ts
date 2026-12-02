import type { AmselResult } from './amsel';
import type { NugentResult } from '@/types/report';

export type ConclusionCase =
  | 'normal'
  | 'intermediate'
  | 'intermediate_amsel_positive'
  | 'bacterial_vaginosis'
  | 'discordant';

// Cruza a classificação laboratorial (Nugent) com o critério clínico (Amsel) para decidir
// qual conclusão padrão sugerir. Nugent 4–6 não fecha diagnóstico sozinho; com Amsel ≥ 3
// (critério clínico de vaginose bacteriana, Amsel 1983) o texto diz isso, em vez de negar
// critérios. Nugent normal + Amsel negativo (ou vaginose + Amsel positivo) são os casos
// concordantes; Nugent 0–3 com Amsel positivo ou 7–10 com Amsel negativo é discordante e
// pede correlação clínica em vez de uma conclusão automática.
export function classifyConclusionCase(
  nugent: NugentResult | null,
  amsel: AmselResult | null,
): ConclusionCase | null {
  if (!nugent || !amsel) return null;

  if (nugent.classification === 'intermediate') {
    return amsel.diagnosis ? 'intermediate_amsel_positive' : 'intermediate';
  }
  if (nugent.classification === 'bacterial_vaginosis' && amsel.diagnosis) return 'bacterial_vaginosis';
  if (nugent.classification === 'normal' && !amsel.diagnosis) return 'normal';
  return 'discordant';
}
