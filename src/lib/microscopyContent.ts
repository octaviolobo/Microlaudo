import {
  ACCESSORY_FLORAS,
  AMOUNTS,
  COLLECTION_SITES,
  COMPLAINTS,
  CYCLE_PHASES,
  CYTOLYSIS_LEVELS,
  FLORA_AMOUNTS,
  FUNGAL_FORMS,
  HORMONAL_STATUSES,
  HORMONE_USES,
  LACTOBACILLARY_GRADES,
  LEUKOCYTE_COUNTS,
  MICROSCOPY_NOTES_MAX_LENGTH,
  OTHER_ELEMENTS,
  PARABASAL_PROPORTIONS,
  PHOTO_STAINS,
  SAMPLE_ADEQUACIES,
  TEXT_STYLES,
  TOXIC_LEUKOCYTES,
  optionValues,
} from '@/constants/microscopy-options';

import { AppError, ErrorCodes } from './errors';

import type { Json } from '@/types/database';
import type {
  CibleyCriteria,
  DondersItems,
  DondersPoints,
  MicroscopyClinicalContext,
  MicroscopyContent,
  MicroscopyDetailedFindings,
} from '@/types/microscopy';

// ─── Defaults ─────────────────────────────────────────────────────
// Tudo começa "não informado": a ficha completa é opcional e o laudo simples de antes
// continua saindo igual se o médico não preencher nada.

export function createDefaultMicroscopyContent(): MicroscopyContent {
  return {
    kind: 'microscopia',
    version: 1,
    clinical: {
      complaints: [],
      complaint_notes: '',
      collection_site: null,
      hormonal_status: null,
      cycle_phase: null,
      hormone_use: null,
    },
    findings: {
      sample_adequacy: null,
      lactobacillary_grade: null,
      superficial_cells: null,
      intermediate_cells: null,
      parabasal_cells: null,
      cytolysis: null,
      accessory_flora: null,
      accessory_flora_amount: null,
      leukocyte_count: null,
      toxic_leukocytes: null,
      fungal_forms: [],
      other_elements: [],
      notes: '',
    },
    text_style: 'topicos',
    donders: {
      lactobacillary_grade: null,
      leukocytes: null,
      toxic_leukocytes: null,
      background_flora: null,
      parabasal_cells: null,
    },
    cibley: {
      ph_35_45: null,
      increased_lactobacilli: null,
      cytolysis: null,
      few_leukocytes: null,
      no_pathogens: null,
      discharge: null,
    },
    photo_stains: {},
  };
}

// ─── Parse (banco → app) ──────────────────────────────────────────
// Tolerante: campo ausente ou inválido volta ao default (laudo antigo ou content NULL
// abre com a ficha vazia).

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function pickNullableEnum<V extends string>(value: unknown, allowed: readonly V[]): V | null {
  return allowed.includes(value as V) ? (value as V) : null;
}

function pickEnumList<V extends string>(value: unknown, allowed: readonly V[]): V[] {
  if (!Array.isArray(value)) return [];
  // Sem repetidos e na ordem das opções, para o texto sair sempre igual.
  return allowed.filter((v) => value.includes(v));
}

function pickString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function pickNullableBool(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function pickPoints(value: unknown): DondersPoints | null {
  return value === 0 || value === 1 || value === 2 ? value : null;
}

// Content de microscopia é reconhecido pelo discriminador `kind`.
export function isMicroscopyContentJson(json: Json | null | undefined): boolean {
  return isObj(json) && json.kind === 'microscopia';
}

function parseClinical(raw: unknown): MicroscopyClinicalContext {
  const r = isObj(raw) ? raw : {};
  const hormonal = pickNullableEnum(r.hormonal_status, optionValues(HORMONAL_STATUSES));
  return {
    complaints: pickEnumList(r.complaints, optionValues(COMPLAINTS)),
    complaint_notes: pickString(r.complaint_notes),
    collection_site: pickNullableEnum(r.collection_site, optionValues(COLLECTION_SITES)),
    hormonal_status: hormonal,
    cycle_phase: hormonal === 'menacme' ? pickNullableEnum(r.cycle_phase, optionValues(CYCLE_PHASES)) : null,
    hormone_use: pickNullableEnum(r.hormone_use, optionValues(HORMONE_USES)),
  };
}

function parseFindings(raw: unknown): MicroscopyDetailedFindings {
  const r = isObj(raw) ? raw : {};
  return {
    sample_adequacy: pickNullableEnum(r.sample_adequacy, optionValues(SAMPLE_ADEQUACIES)),
    lactobacillary_grade: pickNullableEnum(r.lactobacillary_grade, optionValues(LACTOBACILLARY_GRADES)),
    superficial_cells: pickNullableEnum(r.superficial_cells, optionValues(AMOUNTS)),
    intermediate_cells: pickNullableEnum(r.intermediate_cells, optionValues(AMOUNTS)),
    parabasal_cells: pickNullableEnum(r.parabasal_cells, optionValues(PARABASAL_PROPORTIONS)),
    cytolysis: pickNullableEnum(r.cytolysis, optionValues(CYTOLYSIS_LEVELS)),
    accessory_flora: pickNullableEnum(r.accessory_flora, optionValues(ACCESSORY_FLORAS)),
    accessory_flora_amount: pickNullableEnum(r.accessory_flora_amount, optionValues(FLORA_AMOUNTS)),
    leukocyte_count: pickNullableEnum(r.leukocyte_count, optionValues(LEUKOCYTE_COUNTS)),
    toxic_leukocytes: pickNullableEnum(r.toxic_leukocytes, optionValues(TOXIC_LEUKOCYTES)),
    fungal_forms: pickEnumList(r.fungal_forms, optionValues(FUNGAL_FORMS)),
    other_elements: pickEnumList(r.other_elements, optionValues(OTHER_ELEMENTS)),
    notes: pickString(r.notes),
  };
}

function parseDonders(raw: unknown): DondersItems {
  const r = isObj(raw) ? raw : {};
  return {
    lactobacillary_grade: pickPoints(r.lactobacillary_grade),
    leukocytes: pickPoints(r.leukocytes),
    toxic_leukocytes: pickPoints(r.toxic_leukocytes),
    background_flora: pickPoints(r.background_flora),
    parabasal_cells: pickPoints(r.parabasal_cells),
  };
}

function parseCibley(raw: unknown): CibleyCriteria {
  const r = isObj(raw) ? raw : {};
  return {
    ph_35_45: pickNullableBool(r.ph_35_45),
    increased_lactobacilli: pickNullableBool(r.increased_lactobacilli),
    cytolysis: pickNullableBool(r.cytolysis),
    few_leukocytes: pickNullableBool(r.few_leukocytes),
    no_pathogens: pickNullableBool(r.no_pathogens),
    discharge: pickNullableBool(r.discharge),
  };
}

function parsePhotoStains(raw: unknown): MicroscopyContent['photo_stains'] {
  const r = isObj(raw) ? raw : {};
  const out: MicroscopyContent['photo_stains'] = {};
  for (const slot of ['1', '2', '3'] as const) {
    const stain = pickNullableEnum(r[slot], optionValues(PHOTO_STAINS));
    if (stain) out[slot] = stain;
  }
  return out;
}

export function parseMicroscopyContent(json: Json | null | undefined): MicroscopyContent {
  const d = createDefaultMicroscopyContent();
  if (!isMicroscopyContentJson(json)) return d;
  const r = json as Obj;
  return {
    kind: 'microscopia',
    version: 1,
    clinical: parseClinical(r.clinical),
    findings: parseFindings(r.findings),
    text_style: pickNullableEnum(r.text_style, optionValues(TEXT_STYLES)) ?? d.text_style,
    donders: parseDonders(r.donders),
    cibley: parseCibley(r.cibley),
    photo_stains: parsePhotoStains(r.photo_stains),
  };
}

// ─── Validação (app → banco) ──────────────────────────────────────

function fail(message: string): never {
  throw new AppError(ErrorCodes.VALIDATION_FAILED, message);
}

function checkText(value: string, label: string): void {
  if (value.length > MICROSCOPY_NOTES_MAX_LENGTH) {
    fail(`${label} excede o limite de ${MICROSCOPY_NOTES_MAX_LENGTH} caracteres`);
  }
}

// O parse já descarta valores fora das opções; aqui ficam os limites de tamanho.
export function validateMicroscopyContent(c: MicroscopyContent): void {
  checkText(c.clinical.complaint_notes, 'Queixa — detalhes');
  checkText(c.findings.notes, 'Achados — observações');
}

// Json do supabase-js não aceita tipos com campos literal/opcionais sem cast.
export function microscopyContentToJson(c: MicroscopyContent): Json {
  return c as unknown as Json;
}

// Ficha completa sem nada preenchido (o formato do texto não conta).
export function isMicroscopyContentEmpty(c: MicroscopyContent): boolean {
  const empty = createDefaultMicroscopyContent();
  return JSON.stringify({ ...c, text_style: empty.text_style }) === JSON.stringify(empty);
}

// Valor da coluna content ao salvar: ficha vazia vai como NULL. Assim quem não usa a
// ficha completa grava exatamente como antes (inclusive antes da migration 018).
export function microscopyContentColumn(c: MicroscopyContent | null): Json | null {
  if (!c || isMicroscopyContentEmpty(c)) return null;
  return microscopyContentToJson(c);
}

// O médico preencheu algo da ficha completa? Laudo sem nada continua igual ao de antes.
export function hasClinicalContext(c: MicroscopyClinicalContext): boolean {
  return (
    c.complaints.length > 0 ||
    c.complaint_notes.trim() !== '' ||
    c.collection_site !== null ||
    c.hormonal_status !== null ||
    c.hormone_use !== null
  );
}
