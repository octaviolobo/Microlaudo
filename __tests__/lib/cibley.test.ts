import { describe, expect, it } from '@jest/globals';

import { evaluateCibley, resolveCibleyCriteria, suggestCibleyCriteria } from '@/lib/cibley';
import { createDefaultMicroscopyContent } from '@/lib/microscopyContent';

import type { CibleyCriteria } from '@/types/microscopy';

const ALL_TRUE: CibleyCriteria = {
  ph_35_45: true,
  increased_lactobacilli: true,
  cytolysis: true,
  few_leukocytes: true,
  no_pathogens: true,
  discharge: true,
};

describe('evaluateCibley', () => {
  it('compatível só com os seis critérios presentes', () => {
    expect(evaluateCibley(ALL_TRUE)).toEqual({ metCount: 6, evaluatedCount: 6, total: 6, compatible: true });
    const r = evaluateCibley({ ...ALL_TRUE, discharge: false });
    expect(r.metCount).toBe(5);
    expect(r.compatible).toBe(false);
  });

  it('conta os não avaliados à parte', () => {
    expect(evaluateCibley({ ...ALL_TRUE, ph_35_45: null }).evaluatedCount).toBe(5);
  });
});

describe('suggestCibleyCriteria', () => {
  function caseVC() {
    const content = createDefaultMicroscopyContent();
    content.clinical.complaints = ['corrimento', 'prurido'];
    content.findings.lactobacillary_grade = 'I';
    content.findings.cytolysis = 'intensa';
    content.findings.leukocyte_count = 'ate_10';
    return {
      phValue: 4.0,
      lactobacilli: 'numerosos' as const,
      leukocytes: 'raros' as const,
      trichomonas: 'ausente' as const,
      clueCells: 'ausente' as const,
      fungalElements: 'ausente' as const,
      content,
    };
  }

  it('caso típico de vaginose citolítica: todos sugeridos', () => {
    expect(suggestCibleyCriteria(caseVC())).toEqual(ALL_TRUE);
  });

  it('pH fora da faixa', () => {
    expect(suggestCibleyCriteria({ ...caseVC(), phValue: 5 }).ph_35_45).toBe(false);
    expect(suggestCibleyCriteria({ ...caseVC(), phValue: null }).ph_35_45).toBeNull();
  });

  it('fungos nos achados detalhados derrubam a ausência de patógenos', () => {
    const src = caseVC();
    src.content.findings.fungal_forms = ['pseudo_hifas'];
    expect(suggestCibleyCriteria(src).no_pathogens).toBe(false);
  });

  it('patógeno presente basta para negar, mesmo com outro item sem dado', () => {
    expect(suggestCibleyCriteria({ ...caseVC(), clueCells: null, trichomonas: 'raros' }).no_pathogens).toBe(false);
    expect(suggestCibleyCriteria({ ...caseVC(), clueCells: null }).no_pathogens).toBeNull();
  });

  it('quadro clínico sai da queixa; odor sozinho não conta', () => {
    const src = caseVC();
    src.content.clinical.complaints = ['prurido'];
    expect(suggestCibleyCriteria(src).discharge).toBe(true);
    src.content.clinical.complaints = ['odor'];
    expect(suggestCibleyCriteria(src).discharge).toBe(false);
    src.content.clinical.complaints = ['assintomatica'];
    expect(suggestCibleyCriteria(src).discharge).toBe(false);
    src.content.clinical.complaints = [];
    expect(suggestCibleyCriteria(src).discharge).toBeNull();
  });

  it('citólise discreta e grau IIa não são afirmados nem negados', () => {
    const src = caseVC();
    src.content.findings.cytolysis = 'discreta';
    src.content.findings.lactobacillary_grade = 'IIa';
    const r = suggestCibleyCriteria(src);
    expect(r.cytolysis).toBeNull();
    expect(r.increased_lactobacilli).toBeNull();
    src.content.findings.lactobacillary_grade = 'IIb';
    expect(suggestCibleyCriteria(src).increased_lactobacilli).toBe(false);
  });

  it('ficha vazia: nada sugerido', () => {
    const r = suggestCibleyCriteria({ content: createDefaultMicroscopyContent() });
    expect(Object.values(r).every((v) => v === null)).toBe(true);
  });
});

describe('resolveCibleyCriteria', () => {
  it('confirmado vale sobre sugerido', () => {
    const empty = Object.fromEntries(Object.keys(ALL_TRUE).map((k) => [k, null])) as unknown as CibleyCriteria;
    expect(resolveCibleyCriteria({ ...empty, discharge: false }, ALL_TRUE).discharge).toBe(false);
    expect(resolveCibleyCriteria({ ...empty, discharge: false }, ALL_TRUE).cytolysis).toBe(true);
  });
});
