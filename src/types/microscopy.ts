import type {
  AccessoryFlora,
  Amount,
  CollectionSite,
  Complaint,
  CyclePhase,
  CytolysisLevel,
  FloraAmount,
  FungalForm,
  HormonalStatus,
  HormoneUse,
  LactobacillaryGrade,
  LeukocyteCount,
  OtherElement,
  ParabasalProportion,
  PhotoStain,
  SampleAdequacy,
  TextStyle,
  ToxicLeukocytes,
} from '@/constants/microscopy-options';

// Campos da ficha completa da microscopia, salvos em reports.content (migration 018).
// As colunas tipadas (achados da tabela, Nugent, Amsel) continuam fora daqui.
// `null` = não informado: o item fica fora do texto e do PDF.

export type MicroscopyClinicalContext = {
  complaints: Complaint[];
  complaint_notes: string;
  collection_site: CollectionSite | null;
  hormonal_status: HormonalStatus | null;
  // Só faz sentido no menacme; nos outros estados fica null.
  cycle_phase: CyclePhase | null;
  hormone_use: HormoneUse | null;
};

export type MicroscopyDetailedFindings = {
  sample_adequacy: SampleAdequacy | null;
  lactobacillary_grade: LactobacillaryGrade | null;
  superficial_cells: Amount | null;
  intermediate_cells: Amount | null;
  parabasal_cells: ParabasalProportion | null;
  cytolysis: CytolysisLevel | null;
  accessory_flora: AccessoryFlora | null;
  accessory_flora_amount: FloraAmount | null;
  leukocyte_count: LeukocyteCount | null;
  toxic_leukocytes: ToxicLeukocytes | null;
  fungal_forms: FungalForm[];
  other_elements: OtherElement[];
  notes: string;
};

// Pontos de cada item do escore de vaginite aeróbia (Donders, 2002), 0 a 2 cada.
// `null` = item ainda não confirmado pelo médico (a tela mostra a sugestão da ficha).
export type DondersPoints = 0 | 1 | 2;

export type DondersItems = {
  lactobacillary_grade: DondersPoints | null;
  leukocytes: DondersPoints | null;
  toxic_leukocytes: DondersPoints | null;
  background_flora: DondersPoints | null;
  parabasal_cells: DondersPoints | null;
};

// Critérios de Cibley & Cibley (1991) para vaginose citolítica.
// `null` = não avaliado.
export type CibleyCriteria = {
  ph_35_45: boolean | null;
  increased_lactobacilli: boolean | null;
  cytolysis: boolean | null;
  few_leukocytes: boolean | null;
  no_pathogens: boolean | null;
  discharge: boolean | null;
};

export type MicroscopyContent = {
  // Discriminador: distingue do content do USG (que não tem `kind`).
  kind: 'microscopia';
  version: 1;
  clinical: MicroscopyClinicalContext;
  findings: MicroscopyDetailedFindings;
  // Formato do texto da avaliação gerado automaticamente.
  text_style: TextStyle;
  donders: DondersItems;
  cibley: CibleyCriteria;
  // Coloração de cada foto, pela posição (sort_order 1 a 3) em report_images.
  photo_stains: Partial<Record<'1' | '2' | '3', PhotoStain>>;
};
