import { describe, expect, it } from '@jest/globals';

import {
  calculateDondersScore,
  classifyDondersScore,
  resolveDondersItems,
  suggestDondersItems,
  suggestLactobacillaryGrade,
} from '@/lib/donders';
import { createDefaultMicroscopyContent } from '@/lib/microscopyContent';

import type { DondersItems } from '@/types/microscopy';

const EMPTY: DondersItems = {
  lactobacillary_grade: null,
  leukocytes: null,
  toxic_leukocytes: null,
  background_flora: null,
  parabasal_cells: null,
};

describe('classifyDondersScore', () => {
  it('faixas de Donders (2002)', () => {
    expect(classifyDondersScore(0)).toBe('none');
    expect(classifyDondersScore(2)).toBe('none');
    expect(classifyDondersScore(3)).toBe('light');
    expect(classifyDondersScore(4)).toBe('light');
    expect(classifyDondersScore(5)).toBe('moderate');
    expect(classifyDondersScore(6)).toBe('moderate');
    expect(classifyDondersScore(7)).toBe('severe');
    expect(classifyDondersScore(10)).toBe('severe');
  });
});

describe('calculateDondersScore', () => {
  it('soma os cinco itens', () => {
    expect(
      calculateDondersScore({
        lactobacillary_grade: 1,
        leukocytes: 2,
        toxic_leukocytes: 1,
        background_flora: 2,
        parabasal_cells: 0,
      }),
    ).toEqual({ score: 6, classification: 'moderate' });
  });

  it('não calcula escore parcial', () => {
    expect(calculateDondersScore({ ...EMPTY, lactobacillary_grade: 2 })).toBeNull();
  });
});

describe('suggestLactobacillaryGrade', () => {
  const none = { lactobacillary_grade: null, accessory_flora: null };
  const clean = { cocci: 'ausente', coccobacilliGramPos: 'ausente', coccobacilliGramNeg: 'ausente' } as const;

  it('usa o grau marcado nos achados detalhados', () => {
    expect(suggestLactobacillaryGrade({ lactobacilli: 'numerosos' }, { lactobacillary_grade: 'IIb', accessory_flora: null })).toBe('IIb');
  });

  it('lactobacilos ausentes → III', () => {
    expect(suggestLactobacillaryGrade({ lactobacilli: 'ausente' }, none)).toBe('III');
  });

  it('lactobacilos numerosos sem outras bactérias → I; com outras raras ou algumas → IIa', () => {
    expect(suggestLactobacillaryGrade({ lactobacilli: 'numerosos', ...clean }, none)).toBe('I');
    expect(suggestLactobacillaryGrade({ lactobacilli: 'numerosos', ...clean }, { ...none, accessory_flora: 'cocos' })).toBe('IIa');
    expect(suggestLactobacillaryGrade({ lactobacilli: 'numerosos', ...clean, cocci: 'alguns' }, none)).toBe('IIa');
  });

  it('não sugere quando a comparação é ambígua ou a tabela está incompleta', () => {
    expect(suggestLactobacillaryGrade({ lactobacilli: 'numerosos' }, none)).toBeNull();
    expect(suggestLactobacillaryGrade({ lactobacilli: 'numerosos', ...clean, coccobacilliGramNeg: 'numerosos' }, none)).toBeNull();
    expect(suggestLactobacillaryGrade({ lactobacilli: 'raros', ...clean }, none)).toBeNull();
    expect(suggestLactobacillaryGrade({ lactobacilli: 'alguns', ...clean }, none)).toBeNull();
    expect(suggestLactobacillaryGrade({}, none)).toBeNull();
  });
});

describe('suggestDondersItems', () => {
  it('ficha vazia: nada sugerido', () => {
    expect(suggestDondersItems({}, createDefaultMicroscopyContent().findings)).toEqual(EMPTY);
  });

  it('caso de vaginite aeróbia moderada a partir dos achados detalhados', () => {
    const f = {
      ...createDefaultMicroscopyContent().findings,
      lactobacillary_grade: 'IIb' as const,
      leukocyte_count: 'acima_10_celula' as const,
      toxic_leukocytes: 'ate_50' as const,
      accessory_flora: 'cocos' as const,
      parabasal_cells: 'menos_1' as const,
    };
    const items = suggestDondersItems({ lactobacilli: 'raros' }, f);
    expect(items).toEqual({
      lactobacillary_grade: 1,
      leukocytes: 2,
      toxic_leukocytes: 1,
      background_flora: 2,
      parabasal_cells: 0,
    });
    expect(calculateDondersScore(items)?.classification).toBe('moderate');
  });

  it('citólise sem flora acessória informada conta como flora de fundo 0', () => {
    const f = { ...createDefaultMicroscopyContent().findings, cytolysis: 'intensa' as const };
    expect(suggestDondersItems({}, f).background_flora).toBe(0);
  });

  it('cocobacilos e flora mista não entram nas categorias de Donders', () => {
    const f = { ...createDefaultMicroscopyContent().findings, accessory_flora: 'cocobacilos' as const };
    expect(suggestDondersItems({}, f).background_flora).toBeNull();
  });
});

describe('resolveDondersItems', () => {
  it('o que o médico confirmou vale sobre a sugestão', () => {
    const resolved = resolveDondersItems(
      { ...EMPTY, leukocytes: 0 },
      { ...EMPTY, leukocytes: 2, parabasal_cells: 1 },
    );
    expect(resolved.leukocytes).toBe(0);
    expect(resolved.parabasal_cells).toBe(1);
  });
});
