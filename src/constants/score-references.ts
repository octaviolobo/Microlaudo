import { REFERENCE_DEFAULT } from './report-defaults';

// Referências bibliográficas dos escores usados na microscopia vaginal. Aparecem dentro
// do app, junto de cada escore, e podem ser inseridas no campo de referência do laudo.

export type ScoreKey = 'nugent' | 'amsel' | 'donders' | 'cibley';

export const SCORE_REFERENCES: Record<ScoreKey, string> = {
  nugent: REFERENCE_DEFAULT,
  amsel:
    'Amsel, R., Totten, P. A., Spiegel, C. A., Chen, K. C., Eschenbach, D., & Holmes, K. K. (1983). Nonspecific vaginitis: diagnostic criteria and microbial and epidemiologic associations. The American Journal of Medicine, 74(1), 14-22.',
  donders:
    'Donders, G. G., Vereecken, A., Bosmans, E., Dekeersmaecker, A., Salembier, G., & Spitz, B. (2002). Definition of a type of abnormal vaginal flora that is distinct from bacterial vaginosis: aerobic vaginitis. BJOG: An International Journal of Obstetrics and Gynaecology, 109(1), 34-43.',
  cibley:
    'Cibley, L. J., & Cibley, L. J. (1991). Cytolytic vaginosis. American Journal of Obstetrics and Gynecology, 165(4 Pt 2), 1245-1249.',
};

export const SCORE_ORDER: ScoreKey[] = ['nugent', 'amsel', 'donders', 'cibley'];

// Texto do campo "Referência bibliográfica" com as referências dos escores usados,
// uma por linha, na ordem do laudo.
export function referencesFor(used: ScoreKey[]): string {
  return SCORE_ORDER.filter((key) => used.includes(key))
    .map((key) => SCORE_REFERENCES[key])
    .join('\n');
}
