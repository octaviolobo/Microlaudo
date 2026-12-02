// Opções da ficha completa da microscopia vaginal (contexto clínico, achados detalhados,
// escore de vaginite aeróbia de Donders e critérios de Cibley & Cibley).
// Cada opção tem o valor salvo em reports.content (JSONB) e o trecho usado no texto do
// laudo (`label`). `short` é o rótulo do select na tela, quando o trecho não serve.
// Os textos clínicos são sugestões editáveis: o médico revisa tudo antes de finalizar.

type Option<V extends string> = { value: V; label: string; short?: string };

function options<V extends string>(list: Option<V>[]) {
  return list;
}

export function optionValues<V extends string>(list: Option<V>[]): V[] {
  return list.map((o) => o.value);
}

export function optionLabel<V extends string>(list: Option<V>[], value: V | null | undefined): string | null {
  if (value == null) return null;
  return list.find((o) => o.value === value)?.label ?? null;
}

// Opções no formato do componente Select (rótulo curto, com inicial maiúscula).
export function selectOptions<V extends string>(list: Option<V>[]): { value: V; label: string }[] {
  return list.map((o) => {
    const text = o.short ?? o.label;
    return { value: o.value, label: text.charAt(0).toUpperCase() + text.slice(1) };
  });
}

// Fluxo do laudo: Paciente → Fotos → Nugent/Amsel → Achados → Escores complementares →
// Conclusão → Preview.
export const MICROSCOPY_TOTAL_STEPS = 7;

export const MICROSCOPY_NOTES_MAX_LENGTH = 1000;

// ─── Contexto clínico ─────────────────────────────────────────────

export const COMPLAINTS = options([
  { value: 'assintomatica', label: 'assintomática' },
  { value: 'corrimento', label: 'corrimento' },
  { value: 'prurido', label: 'prurido' },
  { value: 'odor', label: 'odor' },
  { value: 'ardencia', label: 'ardência' },
  { value: 'dispareunia', label: 'dispareunia' },
  { value: 'disuria', label: 'disúria' },
  { value: 'controle', label: 'controle / rastreio' },
]);

export const COLLECTION_SITES = options([
  { value: 'consultorio', label: 'coleta em consultório' },
  { value: 'autocoleta', label: 'autocoleta' },
]);

export const HORMONAL_STATUSES = options([
  { value: 'menacme', label: 'menacme' },
  { value: 'gestacao', label: 'gestação' },
  { value: 'lactacao', label: 'lactação' },
  { value: 'menopausa', label: 'pós-menopausa' },
]);

export const CYCLE_PHASES = options([
  { value: 'menstrual', label: 'fase menstrual' },
  { value: 'folicular', label: 'fase folicular' },
  { value: 'lutea', label: 'fase lútea' },
]);

export const HORMONE_USES = options([
  { value: 'nenhum', label: 'sem uso de hormônio' },
  { value: 'contraceptivo', label: 'uso de contraceptivo hormonal' },
  { value: 'terapia_hormonal', label: 'em terapia hormonal' },
  { value: 'estrogenio_vaginal', label: 'em uso de estrogênio vaginal' },
]);

// ─── Achados detalhados ───────────────────────────────────────────

export const SAMPLE_ADEQUACIES = options([
  { value: 'adequada', label: 'amostra adequada para avaliação' },
  { value: 'limitada', label: 'amostra com limitação para avaliação', short: 'adequada, com limitação' },
  { value: 'inadequada', label: 'amostra inadequada para avaliação' },
]);

// Grau lactobacilar (Donders, 2002): I = lactobacilos numerosos, sem outras bactérias;
// IIa = flora mista, com predomínio de lactobacilos; IIb = flora mista, com lactobacilos
// muito reduzidos pelo aumento de outras bactérias; III = lactobacilos muito reduzidos ou
// ausentes, substituídos por outras bactérias.
export const LACTOBACILLARY_GRADES = options([
  { value: 'I', label: 'grau lactobacilar I (lactobacilos numerosos, sem outras bactérias)', short: 'I — só lactobacilos' },
  { value: 'IIa', label: 'grau lactobacilar IIa (flora mista, com predomínio de lactobacilos)', short: 'IIa — mista, predomínio de lactobacilos' },
  { value: 'IIb', label: 'grau lactobacilar IIb (flora mista, com lactobacilos muito reduzidos pelo aumento de outras bactérias)', short: 'IIb — mista, lactobacilos muito reduzidos' },
  { value: 'III', label: 'grau lactobacilar III (lactobacilos muito reduzidos ou ausentes, substituídos por outras bactérias)', short: 'III — lactobacilos ausentes ou quase' },
]);

// Quantidade semiquantitativa (mesma escala dos achados da tabela).
export const AMOUNTS = options([
  { value: 'ausente', label: 'ausentes' },
  { value: 'raros', label: 'raras' },
  { value: 'alguns', label: 'algumas' },
  { value: 'numerosos', label: 'numerosas' },
]);

export const CYTOLYSIS_LEVELS = options([
  { value: 'ausente', label: 'sem citólise' },
  { value: 'discreta', label: 'citólise discreta' },
  { value: 'moderada', label: 'citólise moderada' },
  { value: 'intensa', label: 'citólise intensa' },
]);

// Proporção de células parabasais entre as epiteliais (item do escore de Donders).
export const PARABASAL_PROPORTIONS = options([
  { value: 'menos_1', label: 'células parabasais ausentes ou < 1%', short: 'ausentes ou < 1%' },
  { value: 'ate_10', label: 'células parabasais em até 10% das células epiteliais', short: 'até 10%' },
  { value: 'acima_10', label: 'células parabasais em mais de 10% das células epiteliais', short: 'mais de 10%' },
]);

// Flora acessória (fundo bacteriano além dos lactobacilos). Os três primeiros valores
// correspondem às categorias do item "flora de fundo" do escore de Donders.
export const ACCESSORY_FLORAS = options([
  { value: 'ausente', label: 'sem flora acessória relevante', short: 'ausente / inexpressiva' },
  { value: 'bacilos_coliformes', label: 'flora acessória de pequenos bacilos (coliformes)', short: 'pequenos bacilos (coliformes)' },
  { value: 'cocos', label: 'flora acessória de cocos, isolados ou em cadeias', short: 'cocos / cocos em cadeia' },
  { value: 'cocobacilos', label: 'flora acessória de cocobacilos Gram-variáveis', short: 'cocobacilos Gram-variáveis' },
  { value: 'mista', label: 'flora acessória mista', short: 'mista' },
]);

export const FLORA_AMOUNTS = options([
  { value: 'escassa', label: 'escassa' },
  { value: 'moderada', label: 'moderada' },
  { value: 'abundante', label: 'abundante' },
]);

// Leucócitos no campo de 400x (item do escore de Donders).
export const LEUKOCYTE_COUNTS = options([
  { value: 'ate_10', label: 'até 10 leucócitos por campo', short: 'até 10 por campo' },
  { value: 'acima_10_campo', label: 'mais de 10 leucócitos por campo, até 10 por célula epitelial', short: '> 10 por campo, até 10 por célula epitelial' },
  { value: 'acima_10_celula', label: 'mais de 10 leucócitos por célula epitelial', short: '> 10 por célula epitelial' },
]);

// Proporção de leucócitos tóxicos (granulosos) (item do escore de Donders).
export const TOXIC_LEUKOCYTES = options([
  { value: 'nenhum', label: 'sem leucócitos tóxicos ou esporádicos', short: 'nenhum ou esporádicos' },
  { value: 'ate_50', label: 'leucócitos tóxicos em até 50% dos leucócitos', short: 'até 50% dos leucócitos' },
  { value: 'acima_50', label: 'leucócitos tóxicos em mais de 50% dos leucócitos', short: 'mais de 50% dos leucócitos' },
]);

export const FUNGAL_FORMS = options([
  { value: 'blastoconidios', label: 'blastoconídios (leveduras)' },
  { value: 'pseudo_hifas', label: 'pseudo-hifas' },
  { value: 'hifas', label: 'hifas' },
]);

// Trichomonas e hemácias já estão na tabela de achados (colunas tipadas); aqui só o que
// não tem coluna própria.
export const OTHER_ELEMENTS = options([
  { value: 'espermatozoides', label: 'espermatozoides' },
  { value: 'leptothrix', label: 'Leptothrix' },
]);

export const TEXT_STYLES = options([
  { value: 'topicos', label: 'em tópicos' },
  { value: 'corrido', label: 'texto corrido' },
]);

// ─── Fotos ────────────────────────────────────────────────────────

export const PHOTO_STAINS = options([
  { value: 'gram', label: 'coloração de Gram', short: 'Gram' },
  { value: 'fresco', label: 'exame a fresco', short: 'A fresco' },
]);

export type Complaint = (typeof COMPLAINTS)[number]['value'];
export type CollectionSite = (typeof COLLECTION_SITES)[number]['value'];
export type HormonalStatus = (typeof HORMONAL_STATUSES)[number]['value'];
export type CyclePhase = (typeof CYCLE_PHASES)[number]['value'];
export type HormoneUse = (typeof HORMONE_USES)[number]['value'];
export type SampleAdequacy = (typeof SAMPLE_ADEQUACIES)[number]['value'];
export type LactobacillaryGrade = (typeof LACTOBACILLARY_GRADES)[number]['value'];
export type Amount = (typeof AMOUNTS)[number]['value'];
export type CytolysisLevel = (typeof CYTOLYSIS_LEVELS)[number]['value'];
export type ParabasalProportion = (typeof PARABASAL_PROPORTIONS)[number]['value'];
export type AccessoryFlora = (typeof ACCESSORY_FLORAS)[number]['value'];
export type FloraAmount = (typeof FLORA_AMOUNTS)[number]['value'];
export type LeukocyteCount = (typeof LEUKOCYTE_COUNTS)[number]['value'];
export type ToxicLeukocytes = (typeof TOXIC_LEUKOCYTES)[number]['value'];
export type FungalForm = (typeof FUNGAL_FORMS)[number]['value'];
export type OtherElement = (typeof OTHER_ELEMENTS)[number]['value'];
export type TextStyle = (typeof TEXT_STYLES)[number]['value'];
export type PhotoStain = (typeof PHOTO_STAINS)[number]['value'];
