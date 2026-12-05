import { describe, expect, it, jest } from '@jest/globals';

import { createDefaultMicroscopyContent, microscopyContentToJson } from '@/lib/microscopyContent';
import { buildReportPdfBlob, buildReportPdfHtml } from '@/lib/reportPdf';
import { createDefaultUsgContent, usgContentToJson } from '@/lib/usgContent';
import { buildUsgReportPdfBlob, buildUsgReportPdfHtml } from '@/lib/usgReportPdf';

import type { DoctorRow, ReportRow } from '@/types/database';

// Título de seção nunca pode ficar sozinho no fim da página: ele vai junto com o
// primeiro item da seção. Gravamos cada texto que o jsPDF escreve (página, fonte e
// tamanho) e geramos laudos fictícios de tamanhos diferentes, para a quebra de
// página cair em todos os pontos do laudo.

type Written = { page: number; text: string; y: number; style: string; size: number };
const mockWritten: Written[] = [];
type MockDoc = {
  text: (...args: unknown[]) => unknown;
  getCurrentPageInfo: () => { pageNumber: number };
  getFont: () => { fontStyle: string };
  getFontSize: () => number;
};

jest.mock('@/lib/jspdfLoader', () => ({
  loadJsPdf: async () => {
    globalThis.TextDecoder = jest.requireActual<typeof import('util')>('util')
      .TextDecoder as unknown as typeof globalThis.TextDecoder;
    const { jsPDF } = jest.requireActual<{ jsPDF: new (...args: unknown[]) => Record<string, unknown> }>(
      'jspdf/dist/jspdf.node.min.js',
    );
    return function RecordingJsPdf(...args: unknown[]) {
      const doc = new jsPDF(...args) as unknown as MockDoc;
      const original = doc.text.bind(doc);
      doc.text = (text: unknown, x: unknown, y: unknown, ...rest: unknown[]) => {
        mockWritten.push({
          page: doc.getCurrentPageInfo().pageNumber,
          text: Array.isArray(text) ? text.join(' ') : String(text),
          y: Number(y),
          style: doc.getFont().fontStyle,
          size: doc.getFontSize(),
        });
        return original(text, x, y, ...rest);
      };
      return doc;
    };
  },
}));

// Dados fictícios (nunca usar dados reais de paciente em teste).
const doctor = {
  id: 'd1',
  user_id: 'u1',
  full_name: 'Dra. Médica Teste',
  crm: '123456/RJ',
  rqe: null,
  clinic_name: 'Clínica Teste',
  clinic_address: 'Rua Exemplo, 100',
  clinic_phone: null,
  clinic_cnpj: null,
  logo_url: null,
  signature_url: null,
  social_links: null,
  default_reference: null,
  preferred_language: 'pt-BR',
  prodoctor_enabled: false,
  trial_reports_used: 0,
  created_at: '2026-11-06T00:00:00Z',
  updated_at: '2026-11-06T00:00:00Z',
} as DoctorRow;

function filler(lines: number): string {
  return Array.from({ length: lines }, (_, i) => `Linha ${i + 1} de texto fictício da avaliação.`).join('\n');
}

function microscopyReport(descriptionLines: number): ReportRow {
  const c = createDefaultMicroscopyContent();
  c.clinical.complaints = ['corrimento'];
  c.clinical.collection_site = 'consultorio';
  c.donders = { lactobacillary_grade: 1, leukocytes: 2, toxic_leukocytes: 1, background_flora: 1, parabasal_cells: 0 };
  c.cibley = {
    ph_35_45: false,
    increased_lactobacilli: false,
    cytolysis: false,
    few_leukocytes: false,
    no_pathogens: true,
    discharge: true,
  };
  return {
    id: 'r1',
    doctor_id: 'd1',
    report_type: 'microscopia',
    content: microscopyContentToJson(c),
    patient_name: 'Paciente Fictícia',
    patient_birth_date: '1990-01-01',
    collection_date: '2026-12-01',
    requesting_doctor: 'Dr(a) Solicitante',
    material: 'Secreção vaginal',
    method: 'Microscopia óptica',
    lactobacilli: 'raros',
    cocci: 'numerosos',
    leukocytes: 'numerosos',
    fungal_elements: 'ausente',
    trichomonas: 'ausente',
    clue_cells: 'presente',
    microscopic_description: filler(descriptionLines),
    nugent_score: 8,
    amsel_homogeneous_discharge: true,
    amsel_whiff_test: true,
    amsel_clue_cells_20: true,
    amsel_ph_above_45: true,
    amsel_ph_value: 5.5,
    conclusion: 'Conclusão fictícia de teste.\nSegunda linha da conclusão.',
    bibliographic_reference: 'Referência fictícia de teste.',
    status: 'completed',
    revision_number: 1,
    updated_at: '2026-12-01T00:00:00Z',
  } as ReportRow;
}

function usgReport(analysisParagraphs: number): ReportRow {
  const c = createDefaultUsgContent();
  c.technique = 'Exame realizado por via transvaginal, com transdutor endocavitário.';
  c.analysis_text = Array.from({ length: analysisParagraphs }, (_, i) => `Parágrafo ${i + 1} fictício da análise.`).join(
    '\n\n',
  );
  return {
    id: 'r2',
    doctor_id: 'd1',
    report_type: 'usg_transvaginal',
    content: usgContentToJson(c),
    patient_name: 'Paciente Fictícia',
    patient_birth_date: '1990-01-01',
    patient_cpf: null,
    patient_sus_card: null,
    collection_date: '2026-12-01',
    requesting_doctor: null,
    conclusion: 'Opinião fictícia do relatório.',
    status: 'completed',
    revision_number: 1,
    updated_at: '2026-12-01T13:49:00Z',
  } as ReportRow;
}

// Texto do corpo (sem o rodapé, que é escrito por último em todas as páginas).
function body(): Written[] {
  return mockWritten.filter((w) => w.y < 790);
}

// Cada título (negrito, 9 pt) precisa ter o texto seguinte na mesma página.
function orphanHeadings(isHeading: (w: Written) => boolean): string[] {
  const items = body();
  return items
    .map((w, i) => ({ w, next: items[i + 1] }))
    .filter(({ w, next }) => isHeading(w) && (!next || next.page !== w.page))
    .map(({ w, next }) => `"${w.text}" na pág. ${w.page}, seguinte na pág. ${next?.page ?? '—'} (y=${w.y})`);
}

const isMicroscopyHeading = (w: Written) => w.style === 'bold' && w.size === 9;
// No USG, além dos títulos, os rótulos "Técnica:", "Análise:" e "Opinião do relatório:".
const isUsgHeading = (w: Written) =>
  (w.style === 'bold' && w.size === 9) || (w.style === 'bold' && w.size === 10 && w.text.endsWith(':'));

describe('PDF da web: título não fica sozinho no fim da página', () => {
  it('microscopia — a quebra cai em cada ponto do laudo', async () => {
    const problems: string[] = [];
    let pages = 0;
    for (let lines = 0; lines <= 70; lines++) {
      mockWritten.length = 0;
      await buildReportPdfBlob(microscopyReport(lines), doctor, []);
      problems.push(...orphanHeadings(isMicroscopyHeading).map((p) => `${lines} linhas: ${p}`));
      pages = Math.max(pages, ...mockWritten.map((w) => w.page));
    }
    expect(pages).toBeGreaterThan(1); // o teste de fato quebra a página
    expect(problems).toEqual([]);
  });

  it('microscopia — o texto depois do título mantém a fonte normal', async () => {
    for (let lines = 0; lines <= 70; lines++) {
      mockWritten.length = 0;
      await buildReportPdfBlob(microscopyReport(lines), doctor, []);
      const amsel = body().findIndex((w) => w.text === 'CRITÉRIOS DE AMSEL');
      const next = body()[amsel + 1];
      expect(next.text).toContain('4 de 4 critérios positivos');
      expect(next.style).toBe('normal');
      expect(next.size).toBe(10);
    }
  });

  it('USG — títulos e rótulos vão com a primeira linha', async () => {
    const problems: string[] = [];
    let pages = 0;
    for (let paragraphs = 1; paragraphs <= 60; paragraphs++) {
      mockWritten.length = 0;
      await buildUsgReportPdfBlob(usgReport(paragraphs), doctor, {}, new Date(2026, 11, 1, 10, 49));
      problems.push(...orphanHeadings(isUsgHeading).map((p) => `${paragraphs} parágrafos: ${p}`));
      pages = Math.max(pages, ...mockWritten.map((w) => w.page));
    }
    expect(pages).toBeGreaterThan(1);
    expect(problems).toEqual([]);
  });
});

describe('PDF do iPhone (HTML do expo-print): título preso ao primeiro item', () => {
  // Cada título fica num bloco .keep (page-break-inside: avoid) junto com o primeiro item.
  function headingsOutsideKeep(html: string, headingClass: RegExp): string[] {
    const bodyHtml = html.slice(html.indexOf('<body>'));
    const all = bodyHtml.match(headingClass) ?? [];
    const kept = bodyHtml.match(new RegExp(`<div class="keep">\\s*${headingClass.source}`, 'g')) ?? [];
    return all.length === kept.length ? [] : all;
  }

  it('microscopia: todo título está num bloco que não quebra, com conteúdo depois dele', async () => {
    const html = await buildReportPdfHtml(microscopyReport(10), doctor, []);
    expect(html).toContain('.keep { break-inside: avoid; page-break-inside: avoid; }');
    expect(headingsOutsideKeep(html, /<div class="heading">[^<]*<\/div>/g)).toEqual([]);
    // Nenhum bloco termina logo depois do título.
    expect(html).not.toMatch(/<div class="heading">[^<]*<\/div>\s*<\/div>/);
    expect(html).toMatch(/<div class="keep"><div class="heading">CRITÉRIOS DE AMSEL<\/div><p class="paragraph">4 de 4 critérios positivos/);
  });

  it('USG: títulos e rótulos estão em blocos que não quebram', async () => {
    const html = await buildUsgReportPdfHtml(usgReport(5), doctor, {}, new Date(2026, 11, 1, 10, 49));
    expect(html).toContain('.keep { break-inside: avoid; page-break-inside: avoid; }');
    expect(headingsOutsideKeep(html, /<div class="heading">[^<]*<\/div>/g)).toEqual([]);
    expect(headingsOutsideKeep(html, /<p class="paragraph bold label">[^<]*<\/p>/g)).toEqual([]);
    expect(html).not.toMatch(/(<div class="heading">[^<]*<\/div>|<p class="paragraph bold label">[^<]*<\/p>)\s*<\/div>/);
  });
});
