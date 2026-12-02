import { describe, expect, it } from '@jest/globals';

import {
  createDefaultMicroscopyContent,
  isMicroscopyContentEmpty,
  isMicroscopyContentJson,
  microscopyContentColumn,
  parseMicroscopyContent,
  validateMicroscopyContent,
} from '@/lib/microscopyContent';
import { AppError } from '@/lib/errors';

import type { Json } from '@/types/database';

describe('parseMicroscopyContent', () => {
  it('content NULL ou de outro tipo abre a ficha vazia', () => {
    expect(parseMicroscopyContent(null)).toEqual(createDefaultMicroscopyContent());
    expect(parseMicroscopyContent({ version: 1, technique: 'x' })).toEqual(createDefaultMicroscopyContent());
  });

  it('descarta valores fora das opções e campos desconhecidos', () => {
    const parsed = parseMicroscopyContent({
      kind: 'microscopia',
      version: 1,
      clinical: { complaints: ['prurido', 'xyz', 'corrimento', 'prurido'], hormonal_status: 'gestacao', cycle_phase: 'lutea' },
      findings: { cytolysis: 'enorme', fungal_forms: ['hifas'], notes: 42 },
      donders: { leukocytes: 3, parabasal_cells: 1 },
      cibley: { discharge: 'sim', cytolysis: true },
      photo_stains: { '1': 'gram', '2': 'azul', '4': 'gram' },
      extra: 'lixo',
    } as Json);
    // ordem das opções, sem repetidos
    expect(parsed.clinical.complaints).toEqual(['corrimento', 'prurido']);
    // fase do ciclo só no menacme
    expect(parsed.clinical.cycle_phase).toBeNull();
    expect(parsed.findings.cytolysis).toBeNull();
    expect(parsed.findings.fungal_forms).toEqual(['hifas']);
    expect(parsed.findings.notes).toBe('');
    expect(parsed.donders.leukocytes).toBeNull();
    expect(parsed.donders.parabasal_cells).toBe(1);
    expect(parsed.cibley.discharge).toBeNull();
    expect(parsed.cibley.cytolysis).toBe(true);
    expect(parsed.photo_stains).toEqual({ '1': 'gram' });
    expect(parsed).not.toHaveProperty('extra');
  });
});

describe('isMicroscopyContentJson', () => {
  it('reconhece pelo discriminador', () => {
    expect(isMicroscopyContentJson({ kind: 'microscopia' })).toBe(true);
    expect(isMicroscopyContentJson({ version: 1 })).toBe(false);
    expect(isMicroscopyContentJson(null)).toBe(false);
  });
});

describe('microscopyContentColumn', () => {
  it('ficha vazia grava NULL (igual a antes da migration 018)', () => {
    const c = createDefaultMicroscopyContent();
    expect(isMicroscopyContentEmpty(c)).toBe(true);
    expect(microscopyContentColumn(c)).toBeNull();
    expect(microscopyContentColumn({ ...c, text_style: 'corrido' })).toBeNull();
    expect(microscopyContentColumn(null)).toBeNull();
  });

  it('ficha preenchida grava o objeto', () => {
    const c = createDefaultMicroscopyContent();
    c.clinical.collection_site = 'autocoleta';
    expect(isMicroscopyContentEmpty(c)).toBe(false);
    expect(microscopyContentColumn(c)).toMatchObject({ kind: 'microscopia', clinical: { collection_site: 'autocoleta' } });
  });
});

describe('validateMicroscopyContent', () => {
  it('limita o tamanho dos textos livres', () => {
    const c = createDefaultMicroscopyContent();
    c.findings.notes = 'a'.repeat(1001);
    expect(() => validateMicroscopyContent(c)).toThrow(AppError);
    c.findings.notes = 'a'.repeat(1000);
    expect(() => validateMicroscopyContent(c)).not.toThrow();
  });
});
