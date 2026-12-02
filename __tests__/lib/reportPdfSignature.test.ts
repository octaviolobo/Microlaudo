import { describe, expect, it, jest } from '@jest/globals';

import { buildReportPdfBlob, buildReportPdfHtml } from '@/lib/reportPdf';

import type { DoctorRow, ReportRow } from '@/types/database';

// O setup do jest-expo instala o TextDecoder do Expo (só UTF-8), que o jsPDF não aceita;
// aqui usamos o do Node (mesmo truque de usgReportPdf.test.ts).
jest.mock('@/lib/jspdfLoader', () => ({
  loadJsPdf: async () => {
    globalThis.TextDecoder = jest.requireActual<typeof import('util')>('util')
      .TextDecoder as unknown as typeof globalThis.TextDecoder;
    return jest.requireActual<{ jsPDF: unknown }>('jspdf/dist/jspdf.node.min.js').jsPDF;
  },
}));

// Dados fictícios (nunca usar dados reais de paciente em teste).
function doctor(social: DoctorRow['social_links'] = null): DoctorRow {
  return {
    id: 'd1',
    user_id: 'u1',
    full_name: 'Dra. Médica Teste',
    crm: '123456/RJ',
    rqe: '7890',
    clinic_name: 'Clínica Teste',
    clinic_address: null,
    clinic_phone: null,
    clinic_cnpj: null,
    logo_url: null,
    signature_url: null,
    social_links: social,
    default_reference: null,
    preferred_language: 'pt-BR',
    prodoctor_enabled: false,
    trial_reports_used: 0,
    created_at: '2026-11-06T00:00:00Z',
    updated_at: '2026-11-06T00:00:00Z',
  } as DoctorRow;
}

const report = {
  id: 'r1',
  doctor_id: 'd1',
  report_type: 'microscopia',
  content: null,
  patient_name: 'Maria Exemplo',
  patient_birth_date: null,
  collection_date: '2026-12-01',
  requesting_doctor: null,
  material: 'Secreção vaginal',
  method: 'Microscopia óptica',
  nugent_score: 2,
  amsel_homogeneous_discharge: false,
  amsel_whiff_test: false,
  amsel_clue_cells_20: false,
  amsel_ph_above_45: false,
  conclusion: 'Flora vaginal tipo I.',
  bibliographic_reference: 'Referência de teste.',
  status: 'completed',
  revision_number: 1,
  updated_at: '2026-12-01T00:00:00Z',
} as ReportRow;

async function pdfText(blob: Blob): Promise<string> {
  return Buffer.from(await blob.arrayBuffer()).toString('latin1');
}

describe('assinatura no fim do laudo', () => {
  it('HTML: linha sempre presente, depois da referência, com nome e CRM/RQE', async () => {
    const html = await buildReportPdfHtml(report, doctor(), []);
    const body = html.slice(html.indexOf('<body>'));
    expect(body).toContain('class="signature-line"');
    expect(body).toContain('class="signature-space"'); // sem imagem: espaço para assinar à mão
    expect(body).toContain('CRM 123456/RJ  ·  RQE 7890');
    expect(body.indexOf('REFERÊNCIA BIBLIOGRÁFICA')).toBeLessThan(body.indexOf('class="signature"'));
  });

  it('PDF da web: gera com nome e CRM/RQE no bloco de assinatura', async () => {
    const raw = await pdfText(await buildReportPdfBlob(report, doctor(), []));
    expect(raw.startsWith('%PDF-')).toBe(true);
    expect(raw).toContain('CRM 123456/RJ');
    expect(raw).toContain('RQE 7890');
  });
});

describe('redes sociais no rodapé', () => {
  const social = { instagram: '@dra.teste', website: 'www.clinica.com.br' };

  it('HTML: mostra as redes preenchidas no rodapé', async () => {
    const html = await buildReportPdfHtml(report, doctor(social), []);
    expect(html).toContain('<div class="footer-social">Instagram @dra.teste  ·  Site www.clinica.com.br</div>');
  });

  it('HTML: sem redes, o rodapé fica como antes', async () => {
    const html = await buildReportPdfHtml(report, doctor(), []);
    expect(html).not.toContain('class="footer-social"');
  });

  it('PDF da web: redes no rodapé', async () => {
    const raw = await pdfText(await buildReportPdfBlob(report, doctor(social), []));
    expect(raw).toContain('Instagram @dra.teste');
    expect(raw).toContain('www.clinica.com.br');
  });
});
