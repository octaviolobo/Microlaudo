import { describe, expect, it } from '@jest/globals';

import { appendShortcut, shortcutText, suggestedShortcuts, CONCLUSION_SHORTCUTS } from '@/lib/conclusionShortcuts';
import { referencesFor, SCORE_REFERENCES } from '@/constants/score-references';
import { REFERENCE_DEFAULT } from '@/constants/report-defaults';

describe('shortcutText', () => {
  it('todos os atalhos têm texto e nenhum promete diagnóstico fechado', () => {
    for (const { key } of CONCLUSION_SHORTCUTS) {
      const text = shortcutText(key);
      expect(text.length).toBeGreaterThan(10);
      expect(text.toLowerCase()).not.toMatch(/diagnóstico confirmado|confirma o diagnóstico/);
    }
  });

  it('inclui o escore de Nugent quando houver', () => {
    expect(shortcutText('flora_3', { nugentScore: 8 })).toBe(
      'Flora vaginal tipo III, com escassez ou ausência de lactobacilos (escore de Nugent 8/10).',
    );
  });

  it('vaginite aeróbia com o grau do escore de Donders', () => {
    expect(shortcutText('aerobic_vaginitis', { donders: { score: 5, classification: 'moderate' } })).toBe(
      'Achados compatíveis com vaginite aeróbia moderada (escore de Donders 5/10).',
    );
    expect(shortcutText('aerobic_vaginitis')).toBe('Achados compatíveis com vaginite aeróbia.');
  });
});

describe('suggestedShortcuts', () => {
  it('indica os atalhos pela ficha', () => {
    expect(
      suggestedShortcuts({
        nugentClassification: 'bacterial_vaginosis',
        donders: { score: 3, classification: 'light' },
        cibley: { metCount: 6, evaluatedCount: 6, total: 6, compatible: true },
        fungalElements: 'raros',
        trichomonas: 'ausente',
      }),
    ).toEqual(['flora_3', 'bacterial_vaginosis', 'aerobic_vaginitis', 'candidiasis', 'cytolytic_vaginosis']);
  });

  it('ficha vazia: nenhum', () => {
    expect(suggestedShortcuts({})).toEqual([]);
  });
});

describe('appendShortcut', () => {
  it('acrescenta em linha nova e não repete', () => {
    expect(appendShortcut('', 'A.')).toBe('A.');
    expect(appendShortcut('A.', 'B.')).toBe('A.\nB.');
    expect(appendShortcut('A.\nB.', 'B.')).toBe('A.\nB.');
  });
});

describe('referencesFor', () => {
  it('uma referência por linha, na ordem do laudo', () => {
    expect(referencesFor(['cibley', 'nugent'])).toBe(`${REFERENCE_DEFAULT}\n${SCORE_REFERENCES.cibley}`);
    expect(referencesFor([])).toBe('');
  });
});
