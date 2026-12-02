import { describe, expect, it } from '@jest/globals';

import { createDefaultMicroscopyContent } from '@/lib/microscopyContent';
import {
  cibleyResultText,
  clinicalContextLines,
  dondersResultText,
  generateEvaluationSentences,
  generateEvaluationText,
  joinPt,
  photoCaption,
} from '@/lib/microscopyText';

import type { MicroscopyDetailedFindings } from '@/types/microscopy';

function filled(): MicroscopyDetailedFindings {
  return {
    ...createDefaultMicroscopyContent().findings,
    sample_adequacy: 'adequada',
    lactobacillary_grade: 'IIb',
    superficial_cells: 'numerosos',
    intermediate_cells: 'alguns',
    parabasal_cells: 'menos_1',
    cytolysis: 'ausente',
    accessory_flora: 'cocos',
    accessory_flora_amount: 'moderada',
    leukocyte_count: 'acima_10_celula',
    toxic_leukocytes: 'ate_50',
    fungal_forms: ['blastoconidios', 'pseudo_hifas'],
    other_elements: ['espermatozoides'],
    notes: 'Muco abundante',
  };
}

describe('joinPt', () => {
  it('lista em português', () => {
    expect(joinPt([])).toBe('');
    expect(joinPt(['a'])).toBe('a');
    expect(joinPt(['a', 'b'])).toBe('a e b');
    expect(joinPt(['a', 'b', 'c'])).toBe('a, b e c');
  });
});

describe('generateEvaluationSentences', () => {
  it('sem achado detalhado: nada', () => {
    expect(generateEvaluationSentences(createDefaultMicroscopyContent().findings)).toEqual([]);
    expect(generateEvaluationText(createDefaultMicroscopyContent().findings, 'topicos')).toBeNull();
  });

  it('frases na ordem de leitura da lâmina', () => {
    expect(generateEvaluationSentences(filled())).toEqual([
      'Amostra adequada para avaliação.',
      'Grau lactobacilar IIb (flora mista, com lactobacilos muito reduzidos pelo aumento de outras bactérias).',
      'Células epiteliais: superficiais numerosas e intermediárias algumas.',
      'Células parabasais ausentes ou < 1%.',
      'Sem citólise.',
      'Flora acessória de cocos, isolados ou em cadeias (quantidade moderada).',
      'Mais de 10 leucócitos por célula epitelial.',
      'Leucócitos tóxicos em até 50% dos leucócitos.',
      'Elementos fúngicos: blastoconídios (leveduras) e pseudo-hifas.',
      'Presença de espermatozoides.',
      'Muco abundante.',
    ]);
  });

  it('flora acessória ausente não leva quantidade', () => {
    const f = { ...createDefaultMicroscopyContent().findings, accessory_flora: 'ausente' as const, accessory_flora_amount: 'abundante' as const };
    expect(generateEvaluationSentences(f)).toEqual(['Sem flora acessória relevante.']);
  });
});

describe('generateEvaluationText', () => {
  it('tópicos ou corrido', () => {
    const f = { ...createDefaultMicroscopyContent().findings, sample_adequacy: 'adequada' as const, cytolysis: 'discreta' as const };
    expect(generateEvaluationText(f, 'topicos')).toBe('• Amostra adequada para avaliação.\n• Citólise discreta.');
    expect(generateEvaluationText(f, 'corrido')).toBe('Amostra adequada para avaliação. Citólise discreta.');
  });
});

describe('clinicalContextLines', () => {
  it('vazio quando nada foi informado', () => {
    expect(clinicalContextLines(createDefaultMicroscopyContent().clinical)).toEqual([]);
  });

  it('queixa, coleta e contexto hormonal', () => {
    const c = createDefaultMicroscopyContent().clinical;
    c.complaints = ['corrimento', 'prurido'];
    c.complaint_notes = 'Há 2 semanas';
    c.collection_site = 'autocoleta';
    c.hormonal_status = 'menacme';
    c.cycle_phase = 'lutea';
    c.hormone_use = 'contraceptivo';
    expect(clinicalContextLines(c)).toEqual([
      { label: 'Queixa', value: 'Corrimento e prurido. Há 2 semanas' },
      { label: 'Coleta', value: 'Autocoleta' },
      { label: 'Contexto hormonal', value: 'Menacme, fase lútea, uso de contraceptivo hormonal' },
    ]);
  });

  it('fase do ciclo fora do menacme não aparece', () => {
    const c = createDefaultMicroscopyContent().clinical;
    c.hormonal_status = 'menopausa';
    c.cycle_phase = 'lutea';
    expect(clinicalContextLines(c)).toEqual([{ label: 'Contexto hormonal', value: 'Pós-menopausa' }]);
  });
});

describe('textos dos escores e das fotos', () => {
  it('Donders', () => {
    expect(dondersResultText({ score: 2, classification: 'none' })).toBe(
      'Escore de vaginite aeróbia (Donders): 2/10 — sem sinais de vaginite aeróbia',
    );
    expect(dondersResultText({ score: 5, classification: 'moderate' })).toContain('vaginite aeróbia moderada');
  });

  it('Cibley', () => {
    expect(cibleyResultText({ metCount: 4, evaluatedCount: 6, total: 6, compatible: false })).toBe(
      '4 de 6 critérios de Cibley & Cibley presentes',
    );
    expect(cibleyResultText({ metCount: 6, evaluatedCount: 6, total: 6, compatible: true })).toContain(
      'compatíveis com vaginose citolítica',
    );
  });

  it('legenda da foto', () => {
    expect(photoCaption(1, 'gram')).toBe('Campo 1 — coloração de Gram');
    expect(photoCaption(2, 'fresco')).toBe('Campo 2 — exame a fresco');
    expect(photoCaption(3, undefined)).toBe('Campo 3');
  });
});
