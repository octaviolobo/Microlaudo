import { create } from 'zustand';

import { pointsToMorphotypes } from '@/lib/nugent';
import { FINDING_LEVELS } from '@/constants/findings-options';
import { parseUsgContent } from '@/lib/usgContent';
import { createDefaultMicroscopyContent, parseMicroscopyContent } from '@/lib/microscopyContent';

import type { ReportRow } from '@/types/database';
import type {
  Report,
  PatientData,
  Findings,
  AmselCriteria,
  Morphotypes,
  FindingLevel,
  ReportType,
} from '@/types/report';
import type { UsgSection, UsgTransvaginalContent } from '@/types/usg';
import type { MicroscopyContent } from '@/types/microscopy';

function toReportType(value: string): ReportType {
  return value === 'usg_transvaginal' ? 'usg_transvaginal' : 'microscopia';
}

function toFindingLevel(value: string | null): FindingLevel | undefined {
  if (!value) return undefined;
  return (FINDING_LEVELS as string[]).includes(value) ? (value as FindingLevel) : undefined;
}

type FindingsPatch = Partial<Omit<Findings, 'description'>> & { microscopic_description?: string };

type ReportState = {
  reportId: string | null;
  currentReport: Partial<Report> | null;
  // Morphotypes ficam separados do Report: são os níveis qualitativos que o médico informa.
  // A conversão MorphotypeLevel → pontos ocorre em src/lib/nugent.ts ao finalizar.
  morphotypes: Partial<Morphotypes> | null;
  isDirty: boolean;
  currentStep: number;
  // Tipo do laudo em edição. Microscopia usa currentReport/morphotypes; USG usa usgContent.
  reportType: ReportType;
  usgContent: UsgTransvaginalContent | null;
  // Ficha completa da microscopia (reports.content, migration 018). Sempre presente em
  // laudos de microscopia; vazia quando o médico não preencheu nada.
  microscopyContent: MicroscopyContent | null;
  // Patch raso de uma seção da ficha completa (clinical, findings, donders, cibley...).
  setMicroscopyContent: (patch: Partial<Omit<MicroscopyContent, 'kind' | 'version'>>) => void;
  // Inicia um laudo novo do tipo informado (limpa o estado anterior).
  startReport: (type: ReportType, initialUsgContent?: UsgTransvaginalContent) => void;
  // Patch raso de uma seção do USG (útero, colo, endométrio, ovários).
  setUsgSection: <S extends UsgSection>(section: S, patch: Partial<UsgTransvaginalContent[S]>) => void;
  // Patch dos campos de topo do USG (técnica, líquido livre, texto da análise).
  setUsgContent: (patch: Partial<Omit<UsgTransvaginalContent, UsgSection | 'version'>>) => void;
  setReportId: (id: string) => void;
  setPatientData: (data: PatientData) => void;
  setFindings: (findings: FindingsPatch) => void;
  setMorphotypes: (morphotypes: Partial<Morphotypes>) => void;
  setAmsel: (amsel: Partial<AmselCriteria>) => void;
  setConclusion: (conclusion: string, reference?: string) => void;
  setPdfUrl: (url: string) => void;
  setStep: (step: number) => void;
  // Popula o estado completo a partir de um laudo persistido (edição / retomar rascunho).
  // Diferente dos setters incrementais (que servem para IR preenchendo um laudo NOVO),
  // hydrate substitui `currentReport` inteiro e reconstrói os morfotipos qualitativos a
  // partir dos pontos salvos usando pointsToMorphotypes (ver caveat da conversão inversa
  // do mobiluncus em src/lib/nugent.ts).
  hydrate: (report: ReportRow) => void;
  reset: () => void;
};

const INITIAL_STATE = {
  reportId: null,
  currentReport: null,
  morphotypes: null,
  isDirty: false,
  currentStep: 1,
  reportType: 'microscopia' as ReportType,
  usgContent: null,
  microscopyContent: null as MicroscopyContent | null,
};

export const useReportStore = create<ReportState>((set) => ({
  ...INITIAL_STATE,

  startReport: (reportType, initialUsgContent) =>
    set({
      ...INITIAL_STATE,
      reportType,
      usgContent: reportType === 'microscopia' ? null : (initialUsgContent ?? null),
      microscopyContent: reportType === 'microscopia' ? createDefaultMicroscopyContent() : null,
    }),

  setMicroscopyContent: (patch) =>
    set((state) => {
      if (state.reportType !== 'microscopia') return {};
      const base = state.microscopyContent ?? createDefaultMicroscopyContent();
      return { microscopyContent: { ...base, ...patch }, isDirty: true };
    }),

  setUsgSection: (section, patch) =>
    set((state) => {
      if (!state.usgContent) return {};
      return {
        usgContent: {
          ...state.usgContent,
          [section]: { ...state.usgContent[section], ...patch },
        },
        isDirty: true,
      };
    }),

  setUsgContent: (patch) =>
    set((state) => {
      if (!state.usgContent) return {};
      return { usgContent: { ...state.usgContent, ...patch }, isDirty: true };
    }),

  setReportId: (reportId) => set({ reportId }),

  setPatientData: (data) =>
    set((state) => ({
      currentReport: { ...state.currentReport, ...data },
      isDirty: true,
    })),

  setFindings: (findings) =>
    set((state) => ({
      currentReport: { ...state.currentReport, ...findings },
      isDirty: true,
    })),

  // Guarda os níveis brutos (ex: { lactobacillus: '3+' }).
  // Não toca em currentReport — a conversão para pontos é responsabilidade de lib/nugent.ts.
  setMorphotypes: (morphotypes) =>
    set((state) => ({
      morphotypes: { ...state.morphotypes, ...morphotypes },
      isDirty: true,
    })),

  // `amsel` chega no formato de AmselCriteria (chaves sem prefixo, usado para o cálculo em
  // lib/amsel.ts), mas currentReport segue o formato do Report/DB (chaves `amsel_*`). Precisa
  // mapear explicitamente — um merge direto (`...amsel`) grava nas chaves erradas e deixa
  // `currentReport.amsel_*` sempre undefined (bug: fazia o diagnóstico em findings.tsx/
  // conclusion.tsx nunca fechar, mesmo com o Nugent calculado corretamente).
  setAmsel: (amsel) =>
    set((state) => {
      const patch: Partial<Report> = {};
      if (amsel.homogeneous_discharge !== undefined) patch.amsel_homogeneous_discharge = amsel.homogeneous_discharge;
      if (amsel.whiff_test !== undefined) patch.amsel_whiff_test = amsel.whiff_test;
      if (amsel.clue_cells_20 !== undefined) patch.amsel_clue_cells_20 = amsel.clue_cells_20;
      if (amsel.ph_above_45 !== undefined) patch.amsel_ph_above_45 = amsel.ph_above_45;
      if (amsel.ph_value !== undefined) patch.amsel_ph_value = amsel.ph_value;

      return {
        currentReport: { ...state.currentReport, ...patch },
        isDirty: true,
      };
    }),

  setConclusion: (conclusion, reference) =>
    set((state) => ({
      currentReport: {
        ...state.currentReport,
        conclusion,
        ...(reference !== undefined && { bibliographic_reference: reference }),
      },
      isDirty: true,
    })),

  setPdfUrl: (pdf_url) =>
    set((state) => ({
      currentReport: { ...state.currentReport, pdf_url },
    })),

  setStep: (currentStep) => set({ currentStep }),

  hydrate: (report) => {
    // Reconstrói morfotipos qualitativos a partir dos pontos salvos (best-effort).
    // A conversão do mobiluncus é ambígua (1+ e 2+ → 1 pt; 3+ e 4+ → 2 pts), então
    // pointsToMorphotypes escolhe o menor nível equivalente. O médico pode ajustar antes de
    // re-finalizar.
    const morphotypes = pointsToMorphotypes({
      lactobacillus: report.nugent_lactobacillus,
      gardnerella: report.nugent_gardnerella,
      mobiluncus: report.nugent_mobiluncus,
    });

    const reportType = toReportType(report.report_type);

    set({
      reportId: report.id,
      reportType,
      usgContent: reportType === 'microscopia' ? null : parseUsgContent(report.content),
      microscopyContent: reportType === 'microscopia' ? parseMicroscopyContent(report.content) : null,
      currentReport: {
        report_type: reportType,
        patient_name: report.patient_name,
        patient_birth_date: report.patient_birth_date ?? undefined,
        patient_cpf: report.patient_cpf ?? undefined,
        patient_sus_card: report.patient_sus_card ?? undefined,
        collection_date: report.collection_date,
        requesting_doctor: report.requesting_doctor ?? undefined,
        lactobacilli: toFindingLevel(report.lactobacilli),
        cocci: toFindingLevel(report.cocci),
        coccobacilli_gram_pos: toFindingLevel(report.coccobacilli_gram_pos),
        coccobacilli_gram_neg: toFindingLevel(report.coccobacilli_gram_neg),
        leukocytes: toFindingLevel(report.leukocytes),
        red_blood_cells: toFindingLevel(report.red_blood_cells),
        epithelial_cells: toFindingLevel(report.epithelial_cells),
        fungal_elements: toFindingLevel(report.fungal_elements),
        trichomonas: toFindingLevel(report.trichomonas),
        clue_cells: toFindingLevel(report.clue_cells),
        mucus: toFindingLevel(report.mucus),
        microscopic_description: report.microscopic_description ?? undefined,
        nugent_lactobacillus: report.nugent_lactobacillus ?? undefined,
        nugent_gardnerella: report.nugent_gardnerella ?? undefined,
        nugent_mobiluncus: report.nugent_mobiluncus ?? undefined,
        nugent_score: report.nugent_score ?? undefined,
        amsel_homogeneous_discharge: report.amsel_homogeneous_discharge,
        amsel_whiff_test: report.amsel_whiff_test,
        amsel_clue_cells_20: report.amsel_clue_cells_20,
        amsel_ph_above_45: report.amsel_ph_above_45,
        amsel_ph_value: report.amsel_ph_value ?? undefined,
        conclusion: report.conclusion ?? undefined,
        bibliographic_reference: report.bibliographic_reference ?? undefined,
        pdf_url: report.pdf_url ?? undefined,
      },
      morphotypes,
      isDirty: false,
      currentStep: 1,
    });
  },

  reset: () => set(INITIAL_STATE),
}));
