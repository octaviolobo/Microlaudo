import { i18n } from '@/i18n';
import { FINDINGS_FIELDS } from '@/constants/findings-options';

import { classifyNugentScore } from './nugent';
import { evaluateAmsel } from './amsel';
import { formatDateBR } from './date';
import { loadJsPdf } from './jspdfLoader';
import { evaluateCibley, hasAnyCibleyCriterion } from './cibley';
import { calculateDondersScore } from './donders';
import { parseMicroscopyContent } from './microscopyContent';
import { cibleyResultText, clinicalContextLines, dondersResultText, photoCaption } from './microscopyText';
import { parseSocialLinks, socialFooterText } from './socialLinks';

import type { ReportRow, DoctorRow } from '@/types/database';

export type ReportPdfAssets = {
  logoUrl?: string | null;
  signatureUrl?: string | null;
  // Posição (sort_order 1 a 3) de cada foto de photoUrls, para a legenda da coloração.
  photoSlots?: number[];
};

// Partes da ficha completa (reports.content, migration 018) usadas nos dois PDFs.
// Laudo sem ficha completa: tudo vazio, e o PDF sai igual ao de antes.
function microscopyExtras(report: ReportRow, photoCount: number, photoSlots?: number[]) {
  const content = parseMicroscopyContent(report.content);
  const donders = calculateDondersScore(content.donders);
  const cibley = hasAnyCibleyCriterion(content.cibley) ? evaluateCibley(content.cibley) : null;
  const captions = Array.from({ length: photoCount }, (_, i) => {
    const slot = String(photoSlots?.[i] ?? i + 1) as '1' | '2' | '3';
    return photoCaption(i + 1, content.photo_stains[slot]);
  });
  return {
    contextLines: clinicalContextLines(content.clinical),
    dondersText: donders ? dondersResultText(donders) : null,
    cibleyText: cibley ? cibleyResultText(cibley) : null,
    captions,
  };
}

const FIELD_LABEL_KEYS: Record<string, string> = {
  lactobacilli: 'lactobacilli',
  cocci: 'cocci',
  coccobacilli_gram_pos: 'coccobacilliGramPos',
  coccobacilli_gram_neg: 'coccobacilliGramNeg',
  leukocytes: 'leukocytes',
  red_blood_cells: 'redBloodCells',
  epithelial_cells: 'epithelialCells',
  fungal_elements: 'fungalElements',
  trichomonas: 'trichomonas',
  clue_cells: 'clueCells',
  mucus: 'mucus',
};

function t(key: string, options?: Record<string, unknown>) {
  return i18n.getFixedT('pt-BR', 'clinical')(key, options);
}

function tr(key: string, options?: Record<string, unknown>) {
  return i18n.getFixedT('pt-BR', 'report')(key, options);
}

// Busca os bytes direto via fetch (em vez de um <img crossOrigin>) — a mesma URL
// assinada já é usada por um <Image> sem CORS no preview, e reusar via elemento
// <img> com crossOrigin dispara uma falha de cache do navegador na segunda busca.
export async function loadImageAsDataUrl(url: string): Promise<string> {
  const blob = await fetch(url).then((r) => r.blob());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

const MARGIN_X = 40;
const PAGE_BOTTOM = 780;
const SIGNATURE_LINE_WIDTH = 260;
const SIGNATURE_IMG_WIDTH = 160;
const SIGNATURE_IMG_HEIGHT = 60;
// Espaço mínimo do bloco de assinatura; se não couber, vai para a página seguinte inteiro.
const SIGNATURE_BLOCK_HEIGHT = 28 + SIGNATURE_IMG_HEIGHT + 4 + 14 + 13 + 14;

// "CRM 123456/SP · RQE 7890" (RQE só se houver).
export function doctorRegistryLine(doctor: Pick<DoctorRow, 'crm' | 'rqe'>): string {
  return `CRM ${doctor.crm}${doctor.rqe ? `  ·  RQE ${doctor.rqe}` : ''}`;
}

export async function buildReportPdfBlob(
  report: ReportRow,
  doctor: DoctorRow,
  photoUrls: string[],
  assets: ReportPdfAssets = {},
): Promise<Blob> {
  // Import dinâmico: o build browser do jsPDF quebra ao ser avaliado no
  // runtime nativo (Hermes) com "Unknown encoding: latin1", e o expo-router
  // importa todo app/ estaticamente no boot — um import estático aqui
  // derrubava o app inteiro em mobile antes mesmo de gerar qualquer PDF.
  // Adiar pra dentro da função restringe o crash à própria geração de PDF
  // (hoje só suportada na web, ver guard de Platform em services/pdf.ts).
  // (Mesmo import dinâmico, via loadJsPdf, que os testes trocam pelo build node.)
  const jsPDF = await loadJsPdf();
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - MARGIN_X * 2;
  let y = 50;

  // Título de seção pendente: só é desenhado junto com o primeiro bloco da seção
  // (no ensureSpace desse bloco). Se o título e o primeiro bloco não cabem juntos, os
  // dois vão para a página seguinte — o título nunca fica sozinho no fim da página.
  const HEADING_HEIGHT = 16;
  let pendingHeading: string | null = null;

  function ensureSpace(minHeight: number) {
    const headingHeight = pendingHeading ? HEADING_HEIGHT : 0;
    if (y + headingHeight + minHeight > PAGE_BOTTOM) {
      doc.addPage();
      y = 50;
    }
    if (pendingHeading) {
      const text = pendingHeading;
      pendingHeading = null;
      drawHeading(text);
    }
  }

  function drawHeading(text: string) {
    // Quem chamou o ensureSpace já escolheu fonte e cor do próprio bloco: devolve no fim.
    const font = doc.getFont();
    const fontSize = doc.getFontSize();
    const textColor = doc.getTextColor();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(8, 145, 178);
    doc.text(text.toUpperCase(), MARGIN_X, y);
    doc.setDrawColor(165, 243, 252);
    doc.line(MARGIN_X, y + 3, pageWidth - MARGIN_X, y + 3);
    y += HEADING_HEIGHT;
    doc.setFont(font.fontName, font.fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(textColor);
  }

  function heading(text: string) {
    // Seção anterior sem nenhum bloco: o título dela sai mesmo assim.
    if (pendingHeading) ensureSpace(0);
    doc.setTextColor(30, 41, 59);
    pendingHeading = text;
  }

  function line(label: string, value: string, columnX: number = MARGIN_X + 150) {
    ensureSpace(14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text(`${label}:`, MARGIN_X, y);
    doc.text(value, columnX, y);
    y += 14;
  }

  function paragraph(text: string, color: [number, number, number] = [30, 41, 59]) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, contentWidth) as string[];
    ensureSpace(lines.length * 12);
    doc.text(lines, MARGIN_X, y);
    y += lines.length * 12 + 6;
  }

  // Cabeçalho — logo (se houver) à esquerda, texto ao lado
  const LOGO_SIZE = 50;
  let textX = MARGIN_X;
  const headerTopY = y;
  let logoEmbedded = false;

  if (assets.logoUrl) {
    try {
      const logoDataUrl = await loadImageAsDataUrl(assets.logoUrl);
      const format = logoDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      doc.addImage(logoDataUrl, format, MARGIN_X, headerTopY - 12, LOGO_SIZE, LOGO_SIZE);
      textX = MARGIN_X + LOGO_SIZE + 12;
      logoEmbedded = true;
    } catch (err) {
      console.warn('[reportPdf] falha ao embutir logo no PDF:', err);
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(8, 145, 178);
  doc.text(doctor.clinic_name || 'MicroLaudo', textX, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(22, 78, 99);
  doc.text(
    `${doctor.full_name} — CRM ${doctor.crm}${doctor.rqe ? ` — RQE ${doctor.rqe}` : ''}`,
    textX,
    y,
  );
  y += 14;

  if (doctor.clinic_address || doctor.clinic_phone) {
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text([doctor.clinic_address, doctor.clinic_phone].filter(Boolean).join(' — '), textX, y);
    y += 14;
  }

  // Se a logo foi embutida, garante que o y fique abaixo dela antes da linha
  if (logoEmbedded) {
    const logoBottom = headerTopY - 12 + LOGO_SIZE;
    if (y < logoBottom + 4) y = logoBottom + 4;
  }

  doc.setDrawColor(8, 145, 178);
  doc.setLineWidth(1.2);
  doc.line(MARGIN_X, y, pageWidth - MARGIN_X, y);
  y += 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(30, 41, 59);
  doc.text('Laudo de Microscopia Vaginal', pageWidth / 2, y, { align: 'center' });
  y += 26;

  // Dados do paciente
  heading(tr('steps.patient.title'));
  const patientLabels: string[] = [
    tr('steps.patient.patientName'),
    ...(report.patient_birth_date ? [tr('steps.patient.birthDate')] : []),
    tr('steps.patient.collectionDate'),
    ...(report.requesting_doctor ? [tr('steps.patient.requestingDoctor')] : []),
    tr('material'),
    tr('method'),
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const patientMaxLabelWidth = Math.max(0, ...patientLabels.map((l) => doc.getTextWidth(`${l}:`)));
  const patientColumnX = MARGIN_X + patientMaxLabelWidth + 14;
  line(tr('steps.patient.patientName'), report.patient_name, patientColumnX);
  if (report.patient_birth_date) {
    line(tr('steps.patient.birthDate'), formatDateBR(report.patient_birth_date), patientColumnX);
  }
  line(tr('steps.patient.collectionDate'), formatDateBR(report.collection_date), patientColumnX);
  if (report.requesting_doctor) {
    line(tr('steps.patient.requestingDoctor'), report.requesting_doctor, patientColumnX);
  }
  line(tr('material'), report.material, patientColumnX);
  line(tr('method'), report.method, patientColumnX);
  y += 6;

  const extras = microscopyExtras(report, photoUrls.length, assets.photoSlots);

  // Contexto clínico (ficha completa)
  if (extras.contextLines.length > 0) {
    heading('Contexto clínico');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const contextColumnX =
      MARGIN_X + Math.max(...extras.contextLines.map((l) => doc.getTextWidth(`${l.label}:`))) + 14;
    for (const { label, value } of extras.contextLines) {
      const lines = doc.splitTextToSize(value, pageWidth - MARGIN_X - contextColumnX) as string[];
      ensureSpace(lines.length * 12 + 2);
      doc.setTextColor(30, 41, 59);
      doc.text(`${label}:`, MARGIN_X, y);
      doc.text(lines, contextColumnX, y);
      y += lines.length * 12 + 2;
    }
    y += 6;
  }

  // Fotos dos campos: até 3 por linha, com legenda (campo e coloração)
  if (photoUrls.length > 0) {
    heading(tr('steps.photos.title'));
    const gap = 10;
    const size = Math.floor((contentWidth - gap * 2) / 3);
    ensureSpace(size + 24);
    let x = MARGIN_X;
    for (const [index, url] of photoUrls.entries()) {
      try {
        const dataUrl = await loadImageAsDataUrl(url);
        const format = dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.addImage(dataUrl, format, x, y, size, size);
      } catch (err) {
        // se a imagem falhar ao carregar ou decodificar, pula e segue o laudo
        console.warn('[reportPdf] falha ao embutir foto no PDF:', err);
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(extras.captions[index] ?? '', x + size / 2, y + size + 10, { align: 'center' });
      x += size + gap;
    }
    y += size + 24;
  }

  // Achados microscópicos
  heading(tr('steps.findings.title'));
  const findingsToShow = FINDINGS_FIELDS.map((field) => ({
    field,
    label: t(`findings.${FIELD_LABEL_KEYS[field]}`),
    value: report[field],
  })).filter((f) => f.value);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const maxLabelWidth = Math.max(0, ...findingsToShow.map((f) => doc.getTextWidth(`${f.label}:`)));
  const findingsColumnX = MARGIN_X + maxLabelWidth + 14;

  for (const { label, value } of findingsToShow) {
    line(label, t(`findingLevels.${value}`), findingsColumnX);
  }
  if (report.microscopic_description) {
    y += 4;
    paragraph(report.microscopic_description);
  }
  y += 6;

  // Nugent
  heading(t('nugent.title'));
  if (report.nugent_score != null) {
    paragraph(
      `${t('nugent.result', { score: report.nugent_score })} — ${t(`nugent.classifications.${classifyNugentScore(report.nugent_score)}`)}`,
    );
  } else {
    paragraph('—');
  }

  // Amsel
  const amsel = evaluateAmsel({
    homogeneous_discharge: report.amsel_homogeneous_discharge,
    whiff_test: report.amsel_whiff_test,
    clue_cells_20: report.amsel_clue_cells_20,
    ph_above_45: report.amsel_ph_above_45,
  });
  heading(t('amsel.title'));
  paragraph(
    `${t('amsel.result', { count: amsel.positiveCount })}${amsel.diagnosis ? ` — ${t('amsel.diagnosis')}` : ''}`,
  );
  if (report.amsel_ph_value != null) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const amselPhLabel = t('amsel.phValue');
    const amselColumnX = MARGIN_X + doc.getTextWidth(`${amselPhLabel}:`) + 14;
    line(amselPhLabel, String(report.amsel_ph_value), amselColumnX);
  }
  y += 6;

  // Escores complementares (ficha completa)
  if (extras.dondersText) {
    heading('Vaginite aeróbia (Donders)');
    paragraph(extras.dondersText);
  }
  if (extras.cibleyText) {
    heading('Vaginose citolítica (Cibley & Cibley)');
    paragraph(extras.cibleyText);
  }

  // Conclusão
  if (report.conclusion) {
    heading(tr('steps.conclusion.title'));
    paragraph(report.conclusion);
  }

  if (report.bibliographic_reference) {
    heading(tr('steps.conclusion.bibliographicReference'));
    paragraph(report.bibliographic_reference, [100, 116, 139]);
  }

  // Assinatura no fim do laudo, centralizada: imagem (se houver) sobre a linha, nome e
  // CRM/RQE embaixo. Sem imagem, o espaço fica para assinar à mão.
  let signatureDataUrl: string | null = null;
  if (assets.signatureUrl) {
    try {
      signatureDataUrl = await loadImageAsDataUrl(assets.signatureUrl);
    } catch (err) {
      console.warn('[reportPdf] falha ao embutir assinatura no PDF:', err);
    }
  }
  ensureSpace(SIGNATURE_BLOCK_HEIGHT);
  y += 28;
  if (signatureDataUrl) {
    const format = signatureDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
    doc.addImage(signatureDataUrl, format, (pageWidth - SIGNATURE_IMG_WIDTH) / 2, y, SIGNATURE_IMG_WIDTH, SIGNATURE_IMG_HEIGHT);
  }
  y += SIGNATURE_IMG_HEIGHT + 4;
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.6);
  doc.line((pageWidth - SIGNATURE_LINE_WIDTH) / 2, y, (pageWidth + SIGNATURE_LINE_WIDTH) / 2, y);
  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(doctor.full_name, pageWidth / 2, y, { align: 'center' });
  y += 13;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(doctorRegistryLine(doctor), pageWidth / 2, y, { align: 'center' });
  y += 14;

  // Rodapé em todas as páginas: redes sociais do médico (se houver), revisão e página.
  const socialText = socialFooterText(parseSocialLinks(doctor.social_links));
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    if (socialText) {
      doc.setFontSize(8.5);
      doc.setTextColor(8, 145, 178);
      doc.text(socialText, pageWidth / 2, 798, { align: 'center', maxWidth: contentWidth });
    }
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(tr('revision', { number: report.revision_number }), MARGIN_X, 812);
    doc.text(`${i} / ${pageCount}`, pageWidth - MARGIN_X, 812, { align: 'right' });
  }

  return doc.output('blob');
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Versão HTML do mesmo laudo, usada no nativo (ver src/services/pdf.ts) via
// expo-print — jsPDF (buildReportPdfBlob acima) não roda no Hermes. Reusa os
// mesmos dados/regras de negócio (Nugent, Amsel, labels via i18n) para manter
// o conteúdo idêntico entre web e mobile; só a técnica de renderização muda.
export async function buildReportPdfHtml(
  report: ReportRow,
  doctor: DoctorRow,
  photoUrls: string[],
  assets: ReportPdfAssets = {},
): Promise<string> {
  function heading(text: string): string {
    return `<div class="heading">${escapeHtml(text.toUpperCase())}</div>`;
  }

  function line(label: string, value: string): string {
    return `<div class="line"><span class="label">${escapeHtml(label)}:</span><span class="value">${escapeHtml(value)}</span></div>`;
  }

  function paragraph(text: string, muted = false): string {
    const escaped = escapeHtml(text).replace(/\n/g, '<br/>');
    return `<p class="paragraph${muted ? ' muted' : ''}">${escaped}</p>`;
  }

  // Seção: o título fica num bloco que não quebra (.keep) junto com o primeiro item,
  // para nunca sobrar sozinho no fim da página. O resto da seção quebra normalmente.
  function section(title: string, items: string[]): string {
    const [first = '', ...rest] = items.filter(Boolean);
    return `<div class="keep">${heading(title)}${first}</div>${rest.join('')}`;
  }

  // Cabeçalho — logo (se houver) à esquerda, texto ao lado
  let logoImg = '';
  if (assets.logoUrl) {
    try {
      const logoDataUrl = await loadImageAsDataUrl(assets.logoUrl);
      logoImg = `<img src="${logoDataUrl}" class="logo" />`;
    } catch (err) {
      console.warn('[reportPdf] falha ao embutir logo no PDF:', err);
    }
  }

  const clinicLine = escapeHtml(
    `${doctor.full_name} — CRM ${doctor.crm}${doctor.rqe ? ` — RQE ${doctor.rqe}` : ''}`,
  );
  const addressLine = [doctor.clinic_address, doctor.clinic_phone].filter(Boolean).join(' — ');

  // Dados do paciente
  const patientItems = [
    line(tr('steps.patient.patientName'), report.patient_name),
    report.patient_birth_date
      ? line(tr('steps.patient.birthDate'), formatDateBR(report.patient_birth_date))
      : '',
    line(tr('steps.patient.collectionDate'), formatDateBR(report.collection_date)),
    report.requesting_doctor
      ? line(tr('steps.patient.requestingDoctor'), report.requesting_doctor)
      : '',
    line(tr('material'), report.material),
    line(tr('method'), report.method),
  ];

  const extras = microscopyExtras(report, photoUrls.length, assets.photoSlots);

  const contextHtml = extras.contextLines.length
    ? section('Contexto clínico', extras.contextLines.map((l) => line(l.label, l.value)))
    : '';

  // Fotos dos campos, com legenda (campo e coloração)
  let photosHtml = '';
  if (photoUrls.length > 0) {
    const photoImgs: string[] = [];
    for (const [index, url] of photoUrls.entries()) {
      try {
        const dataUrl = await loadImageAsDataUrl(url);
        photoImgs.push(
          `<figure class="photo-fig"><img src="${dataUrl}" class="photo" /><figcaption>${escapeHtml(extras.captions[index] ?? '')}</figcaption></figure>`,
        );
      } catch (err) {
        // se a imagem falhar ao carregar ou decodificar, pula e segue o laudo
        console.warn('[reportPdf] falha ao embutir foto no PDF:', err);
      }
    }
    if (photoImgs.length > 0) {
      photosHtml = section(tr('steps.photos.title'), [`<div class="photo-row">${photoImgs.join('')}</div>`]);
    }
  }

  // Achados microscópicos
  const findingsToShow = FINDINGS_FIELDS.map((field) => ({
    field,
    label: t(`findings.${FIELD_LABEL_KEYS[field]}`),
    value: report[field],
  })).filter((f) => f.value);

  const findingsItems = findingsToShow.map((f) => line(f.label, t(`findingLevels.${f.value}`)));

  const microscopicDescriptionHtml = report.microscopic_description
    ? paragraph(report.microscopic_description)
    : '';

  // Nugent
  const nugentHtml =
    report.nugent_score != null
      ? paragraph(
          `${t('nugent.result', { score: report.nugent_score })} — ${t(`nugent.classifications.${classifyNugentScore(report.nugent_score)}`)}`,
        )
      : paragraph('—');

  // Amsel
  const amsel = evaluateAmsel({
    homogeneous_discharge: report.amsel_homogeneous_discharge,
    whiff_test: report.amsel_whiff_test,
    clue_cells_20: report.amsel_clue_cells_20,
    ph_above_45: report.amsel_ph_above_45,
  });
  const amselResultHtml = paragraph(
    `${t('amsel.result', { count: amsel.positiveCount })}${amsel.diagnosis ? ` — ${t('amsel.diagnosis')}` : ''}`,
  );
  const amselPhHtml =
    report.amsel_ph_value != null ? line(t('amsel.phValue'), String(report.amsel_ph_value)) : '';

  const extraScoresHtml = [
    extras.dondersText ? section('Vaginite aeróbia (Donders)', [paragraph(extras.dondersText)]) : '',
    extras.cibleyText ? section('Vaginose citolítica (Cibley & Cibley)', [paragraph(extras.cibleyText)]) : '',
  ].join('');

  // Conclusão
  const conclusionHtml = report.conclusion
    ? section(tr('steps.conclusion.title'), [paragraph(report.conclusion)])
    : '';

  // Assinatura no fim do laudo, centralizada (mesma regra do PDF da web).
  let signatureImg = '';
  if (assets.signatureUrl) {
    try {
      signatureImg = `<img src="${await loadImageAsDataUrl(assets.signatureUrl)}" class="signature-img" />`;
    } catch (err) {
      console.warn('[reportPdf] falha ao embutir assinatura no PDF:', err);
    }
  }
  const signatureHtml = `
    <div class="signature">
      ${signatureImg || '<div class="signature-space"></div>'}
      <div class="signature-line"></div>
      <div class="signature-name">${escapeHtml(doctor.full_name)}</div>
      <div class="signature-crm">${escapeHtml(doctorRegistryLine(doctor))}</div>
    </div>`;

  const bibliographicHtml = report.bibliographic_reference
    ? section(tr('steps.conclusion.bibliographicReference'), [paragraph(report.bibliographic_reference, true)])
    : '';

  const footerText = escapeHtml(tr('revision', { number: report.revision_number }));
  const socialText = socialFooterText(parseSocialLinks(doctor.social_links));
  const socialHtml = socialText ? `<div class="footer-social">${escapeHtml(socialText)}</div>` : '';

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; }
      body {
        font-family: Helvetica, Arial, sans-serif;
        color: #1e293b;
        margin: 0;
        padding: 40px;
        font-size: 10pt;
      }
      .header { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
      .logo { width: 50px; height: 50px; object-fit: contain; }
      .clinic-name { font-size: 16pt; font-weight: bold; color: #0891b2; margin: 0 0 4px; }
      .doctor-line { font-size: 10pt; color: #164e63; margin: 0 0 4px; }
      .address-line { font-size: 9pt; color: #64748b; margin: 0; }
      .divider { border: none; border-top: 1.2pt solid #0891b2; margin: 12px 0 16px; }
      .title { font-size: 13pt; font-weight: bold; text-align: center; margin: 0 0 20px; }
      .heading {
        font-size: 9pt;
        font-weight: bold;
        color: #0891b2;
        text-transform: uppercase;
        border-bottom: 1pt solid #a5f3fc;
        padding-bottom: 3px;
        margin: 16px 0 8px;
        break-after: avoid;
        page-break-after: avoid;
      }
      .keep { break-inside: avoid; page-break-inside: avoid; }
      .line { font-size: 10pt; margin-bottom: 6px; }
      .line .label { color: #1e293b; margin-right: 6px; }
      .line .value { color: #1e293b; }
      .paragraph { font-size: 10pt; line-height: 1.4; margin: 4px 0 6px; white-space: pre-wrap; }
      .paragraph.muted { color: #64748b; }
      .photo-row { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
      .photo-fig { margin: 0; width: 165px; text-align: center; }
      .photo { width: 165px; height: 165px; object-fit: cover; border-radius: 4px; }
      .photo-fig figcaption { font-size: 8pt; color: #64748b; margin-top: 3px; }
      .signature { margin: 36px 0 12px; text-align: center; page-break-inside: avoid; }
      .signature-img { width: 160px; height: 60px; object-fit: contain; }
      .signature-space { height: 60px; }
      .signature-line { width: 260px; border-top: 0.6pt solid #1e293b; margin: 4px auto 6px; }
      .signature-name { font-size: 10pt; font-weight: bold; }
      .signature-crm { font-size: 9pt; color: #64748b; margin-top: 2px; }
      .footer { font-size: 8pt; color: #94a3b8; margin-top: 24px; }
      .footer-social { font-size: 8.5pt; color: #0891b2; text-align: center; margin-bottom: 6px; }
    </style>
  </head>
  <body>
    <div class="header">
      ${logoImg}
      <div>
        <p class="clinic-name">${escapeHtml(doctor.clinic_name || 'MicroLaudo')}</p>
        <p class="doctor-line">${clinicLine}</p>
        ${addressLine ? `<p class="address-line">${escapeHtml(addressLine)}</p>` : ''}
      </div>
    </div>
    <hr class="divider" />
    <div class="title">Laudo de Microscopia Vaginal</div>

    ${section(tr('steps.patient.title'), patientItems)}

    ${contextHtml}

    ${photosHtml}

    ${section(tr('steps.findings.title'), [...findingsItems, microscopicDescriptionHtml])}

    ${section(t('nugent.title'), [nugentHtml])}

    ${section(t('amsel.title'), [amselResultHtml, amselPhHtml])}

    ${extraScoresHtml}

    ${conclusionHtml}
    ${bibliographicHtml}
    ${signatureHtml}

    <div class="footer">${socialHtml}${footerText}</div>
  </body>
</html>`;
}
