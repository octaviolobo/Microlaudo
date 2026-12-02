import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import * as Print from 'expo-print';

import { AppError, ErrorCodes } from '@/lib/errors';
import { buildReportPdfBlob, buildReportPdfHtml, type ReportPdfAssets } from '@/lib/reportPdf';
import { buildUsgReportPdfBlob, buildUsgReportPdfHtml, USG_PDF_PAGE_MARGINS } from '@/lib/usgReportPdf';

import { supabase } from './supabase';
import { getProfile } from './profile';
import { getSignedDoctorAssetUrl } from './assets';
import { updateReport } from './reports';

import type { ReportRow } from '@/types/database';

export async function generateAndUploadReportPdf(
  report: ReportRow,
  photoUrls: string[],
  // Posição (sort_order) de cada foto, para a legenda da coloração no PDF da microscopia.
  photoSlots?: number[],
): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new AppError(ErrorCodes.PDF_GENERATION_FAILED, 'Usuário não autenticado');

  const isUsg = report.report_type === 'usg_transvaginal';

  // Na web usamos jsPDF (Blob, ver buildReportPdfBlob); no nativo, jsPDF quebra
  // no Hermes ("Unknown encoding: latin1"), então usamos expo-print para
  // renderizar o mesmo HTML (buildReportPdfHtml) em um PDF local, cujos bytes
  // lemos como ArrayBuffer — ver comentário em readFileBody() em
  // src/services/images.ts sobre por que ArrayBuffer (e não Blob) é
  // necessário pro storage-js aplicar o contentType corretamente no RN.
  let body: Blob | ArrayBuffer;
  try {
    const doctor = await getProfile();

    // Resolve URLs assinadas para logo/assinatura (best-effort — se falhar,
    // o PDF ainda é gerado sem essas imagens).
    const assets: ReportPdfAssets = { photoSlots };
    if (doctor.logo_url) {
      try {
        assets.logoUrl = await getSignedDoctorAssetUrl(doctor.logo_url);
      } catch {
        // silencia — o PDF simplesmente fica sem logo
      }
    }
    if (doctor.signature_url) {
      try {
        assets.signatureUrl = await getSignedDoctorAssetUrl(doctor.signature_url);
      } catch {
        // silencia — o PDF fica sem assinatura
      }
    }

    if (Platform.OS === 'web') {
      body = isUsg
        ? await buildUsgReportPdfBlob(report, doctor, assets)
        : await buildReportPdfBlob(report, doctor, photoUrls, assets);
    } else if (isUsg) {
      const html = await buildUsgReportPdfHtml(report, doctor, assets);
      const { uri } = await Print.printToFileAsync({ html, margins: USG_PDF_PAGE_MARGINS });
      body = await new File(uri).arrayBuffer();
    } else {
      const html = await buildReportPdfHtml(report, doctor, photoUrls, assets);
      const { uri } = await Print.printToFileAsync({ html });
      body = await new File(uri).arrayBuffer();
    }
  } catch (err) {
    throw new AppError(ErrorCodes.PDF_GENERATION_FAILED, 'Falha ao gerar o PDF', err);
  }

  const path = `${user.id}/${report.id}/laudo.pdf`;

  const { error: uploadError } = await supabase.storage
    .from('report-pdfs')
    .upload(path, body, { contentType: 'application/pdf', upsert: true });

  if (uploadError) throw new AppError(ErrorCodes.PDF_UPLOAD_FAILED, uploadError.message, uploadError);

  await updateReport(report.id, { pdf_url: path });

  return path;
}

// Expiração curta (10 min) por política de segurança — ver docs/analise-seguranca.md
// e docs/arquitetura.md §7 ("URLs assinadas com expiração ≤ 10 min").
const SIGNED_URL_EXPIRY_SECONDS = 600;

export async function getSignedPdfUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('report-pdfs')
    .createSignedUrl(path, SIGNED_URL_EXPIRY_SECONDS);
  if (error) throw new AppError(ErrorCodes.PDF_DOWNLOAD_FAILED, error.message, error);
  return data.signedUrl;
}
