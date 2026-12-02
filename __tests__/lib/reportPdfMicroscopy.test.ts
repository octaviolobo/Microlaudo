import { describe, expect, it } from '@jest/globals';

import { createDefaultMicroscopyContent, microscopyContentToJson } from '@/lib/microscopyContent';
import { buildReportPdfHtml } from '@/lib/reportPdf';

import type { DoctorRow, ReportRow } from '@/types/database';

// Dados fictícios (nunca usar dados reais de paciente em teste).
const doctor = {
  id: 'd1',
  user_id: 'u1',
  full_name: 'Dra. Médica Teste',
  crm: '123456/RJ',
  rqe: null,
  clinic_name: 'Clínica Teste',
  clinic_address: null,
  clinic_phone: null,
  clinic_cnpj: null,
  logo_url: null,
  signature_url: null,
  default_reference: null,
  preferred_language: 'pt-BR',
  prodoctor_enabled: false,
  trial_reports_used: 0,
  created_at: '2026-11-06T00:00:00Z',
  updated_at: '2026-11-06T00:00:00Z',
} as DoctorRow;

function microscopyReport(content: ReportRow['content'] = null): ReportRow {
  return {
    id: 'r1',
    doctor_id: 'd1',
    report_type: 'microscopia',
    content,
    patient_name: 'Maria Exemplo',
    patient_birth_date: null,
    patient_cpf: null,
    patient_sus_card: null,
    collection_date: '2026-12-01',
    requesting_doctor: null,
    material: 'Secreção vaginal',
    method: 'Microscopia óptica',
    lactobacilli: 'raros',
    cocci: 'numerosos',
    coccobacilli_gram_pos: null,
    coccobacilli_gram_neg: null,
    leukocytes: 'numerosos',
    red_blood_cells: null,
    epithelial_cells: null,
    fungal_elements: 'ausente',
    trichomonas: 'ausente',
    clue_cells: 'ausente',
    mucus: null,
    microscopic_description: 'Texto da avaliação.',
    nugent_lactobacillus: 3,
    nugent_gardnerella: 0,
    nugent_mobiluncus: 0,
    nugent_score: 3,
    amsel_homogeneous_discharge: false,
    amsel_whiff_test: false,
    amsel_clue_cells_20: false,
    amsel_ph_above_45: true,
    amsel_ph_value: 5.5,
    conclusion: 'Achados compatíveis com vaginite aeróbia moderada (escore de Donders 5/10).',
    bibliographic_reference: null,
    pdf_url: null,
    status: 'completed',
    revision_number: 1,
    evaluation_date: null,
    first_finalized_at: null,
    finalized_identity: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  } as ReportRow;
}

describe('buildReportPdfHtml — ficha completa da microscopia', () => {
  it('laudo sem ficha completa sai como antes (sem as seções novas)', async () => {
    const html = await buildReportPdfHtml(microscopyReport(), doctor, []);
    expect(html).not.toContain('CONTEXTO CLÍNICO');
    expect(html).not.toContain('DONDERS');
    expect(html).not.toContain('CIBLEY');
    expect(html).toContain('Maria Exemplo');
    expect(html).toContain('Texto da avaliação.');
  });

  it('mostra contexto clínico, Donders e Cibley', async () => {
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
    const html = await buildReportPdfHtml(microscopyReport(microscopyContentToJson(c)), doctor, []);

    expect(html).toContain('CONTEXTO CLÍNICO');
    expect(html).toContain('Corrimento');
    expect(html).toContain('Coleta em consultório');
    expect(html).toContain('Escore de vaginite aeróbia (Donders): 5/10 — achados compatíveis com vaginite aeróbia moderada');
    expect(html).toContain('2 de 6 critérios de Cibley &amp; Cibley presentes');
  });

  it('Donders incompleto não aparece', async () => {
    const c = createDefaultMicroscopyContent();
    c.donders.leukocytes = 2;
    const html = await buildReportPdfHtml(microscopyReport(microscopyContentToJson(c)), doctor, []);
    expect(html).not.toContain('DONDERS');
  });
});
