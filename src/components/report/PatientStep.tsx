import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';
import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { stepStyles as s } from '@/components/report/stepStyles';
import { StepIndicator } from '@/components/report/StepIndicator';
import { Input, DatePickerInput, MessageBox } from '@/components/ui';
import { useReportStore } from '@/stores/reportStore';
import { useDoctorStore } from '@/stores/doctorStore';
import { createReport, updateReport } from '@/services/reports';
import { getProfile } from '@/services/profile';
import {
  searchPatients,
  parseProDoctorBirthDate,
  getLastAttendingDoctor,
  isProDoctorEnabled,
} from '@/services/prodoctor';
import { AppError } from '@/lib/errors';
import { isoToday, formatDateBR } from '@/lib/date';
import { formatCpf, formatSusCard } from '@/lib/format';
import { validateCpf, validateSusCard } from '@/lib/validation';
import { Colors, Typography, Spacing, Radius } from '@/constants/theme';

import type { ReactNode } from 'react';
import type { ProDoctorPatientSummary } from '@/services/prodoctor';
import type { ReportUpdate } from '@/types/database';
import type { PatientData, ReportType } from '@/types/report';

function today() {
  return isoToday();
}

const SEARCH_DEBOUNCE_MS = 350;
const MIN_SEARCH_LENGTH = 2;
const BLUR_HIDE_DELAY_MS = 150;

// Step "Dados do Paciente", compartilhado entre os tipos de laudo.
// Microscopia: app/report/patient.tsx. USG: app/report-usg/patient.tsx.
type PatientStepProps = {
  reportType: ReportType;
  nextRoute: Href;
  totalSteps?: number;
  // Rótulo da data principal: "Data da coleta" (microscopia) ou "Data do exame" (USG).
  dateLabelKey?: string;
  // CPF e cartão SUS opcionais (laudo de USG — ver docs/spec-usg-transvaginal.md §5).
  showDocuments?: boolean;
  // Bloco extra do tipo de laudo, abaixo dos dados da paciente (ex.: contexto clínico da
  // microscopia) e os campos que ele salva junto com a paciente.
  extraSection?: ReactNode;
  getExtraPatch?: () => ReportUpdate;
};

export function PatientStep({
  reportType,
  nextRoute,
  totalSteps,
  dateLabelKey = 'steps.patient.collectionDate',
  showDocuments = false,
  extraSection,
  getExtraPatch,
}: PatientStepProps) {
  const { t } = useTranslation('report');
  const { t: tc } = useTranslation('common');

  const reportId = useReportStore((state) => state.reportId);
  const currentReport = useReportStore((state) => state.currentReport);
  const setReportId = useReportStore((state) => state.setReportId);
  const setPatientData = useReportStore((state) => state.setPatientData);
  const setStep = useReportStore((state) => state.setStep);

  const doctor = useDoctorStore((state) => state.doctor);
  const setDoctor = useDoctorStore((state) => state.setDoctor);
  const prodoctorEnabled = isProDoctorEnabled(doctor);

  const [patientName, setPatientName] = useState(currentReport?.patient_name ?? '');
  const [birthDate, setBirthDate] = useState(currentReport?.patient_birth_date ?? '');
  const [collectionDate, setCollectionDate] = useState(currentReport?.collection_date ?? today());
  const [requestingDoctor, setRequestingDoctor] = useState(currentReport?.requesting_doctor ?? '');
  const [cpf, setCpf] = useState(currentReport?.patient_cpf ? formatCpf(currentReport.patient_cpf) : '');
  const [susCard, setSusCard] = useState(
    currentReport?.patient_sus_card ? formatSusCard(currentReport.patient_sus_card) : '',
  );

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Autocomplete de paciente via ProDoctor (ver src/services/prodoctor.ts).
  // Falha na busca nunca bloqueia o preenchimento manual do nome/data.
  const [suggestions, setSuggestions] = useState<ProDoctorPatientSummary[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchTokenRef = useRef(0);

  // Autopreenchimento da médica solicitante a partir do último atendimento
  // realizado da paciente selecionada (ver src/services/prodoctor.ts).
  const [isLoadingDoctor, setIsLoadingDoctor] = useState(false);
  const doctorLookupTokenRef = useRef(0);

  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current);
    },
    [],
  );

  // Preenche "Médico solicitante" com "Dr(a) {nome}" do médico logado por
  // padrão, assumindo que quem preenche o laudo é também quem o solicitou.
  // Como esta é a primeira tela do fluxo, o doctorStore normalmente ainda
  // não foi populado (isso só acontece ao visitar a aba "Meu Perfil"), então
  // buscamos o perfil aqui quando necessário. Nunca sobrescreve um valor já
  // existente (laudo em edição, autopreenchimento do ProDoctor ou edição
  // manual do usuário) e nunca bloqueia a tela em caso de falha — mesmo
  // padrão de "falha silenciosa" usado nas buscas do ProDoctor acima.
  useEffect(() => {
    function applyDefault(fullName: string | null | undefined) {
      if (!fullName) return;
      const defaultValue = t('steps.patient.requestingDoctorDefault', { name: fullName });
      setRequestingDoctor((prev) => (prev.trim() ? prev : defaultValue));
    }

    if (doctor) {
      applyDefault(doctor.full_name);
      return;
    }

    let cancelled = false;
    getProfile()
      .then((data) => {
        if (cancelled) return;
        setDoctor(data);
        applyDefault(data.full_name);
      })
      .catch(() => {
        // Perfil ainda não carregado/disponível: mantém o campo como está.
      });

    return () => {
      cancelled = true;
    };
  }, [doctor, setDoctor, t]);

  function handlePatientNameChange(text: string) {
    setPatientName(text);

    if (!prodoctorEnabled) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);

    const trimmed = text.trim();
    if (trimmed.length < MIN_SEARCH_LENGTH) {
      searchTokenRef.current += 1;
      setSuggestions([]);
      setShowSuggestions(false);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    setShowSuggestions(true);
    const token = ++searchTokenRef.current;

    debounceRef.current = setTimeout(async () => {
      const results = await searchPatients(trimmed);
      // Descarta respostas de buscas antigas (o usuário já digitou algo novo).
      if (token !== searchTokenRef.current) return;
      setSuggestions(results);
      setIsSearching(false);
    }, SEARCH_DEBOUNCE_MS);
  }

  function handleSelectPatient(patient: ProDoctorPatientSummary) {
    if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current);
    searchTokenRef.current += 1;
    setPatientName(patient.nome);
    const iso = parseProDoctorBirthDate(patient.dataNascimento);
    if (iso) setBirthDate(iso);
    setSuggestions([]);
    setShowSuggestions(false);
    setIsSearching(false);

    // Busca em paralelo o médico do último atendimento realizado desta
    // paciente no ProDoctor, para autopreencher "médica solicitante". Nunca
    // bloqueia a tela nem impede edição manual caso a busca falhe/demore.
    const token = ++doctorLookupTokenRef.current;
    setIsLoadingDoctor(true);
    getLastAttendingDoctor(patient.codigo)
      .then((doctorName) => {
        if (token !== doctorLookupTokenRef.current) return;
        if (doctorName) setRequestingDoctor(doctorName);
      })
      .finally(() => {
        if (token === doctorLookupTokenRef.current) setIsLoadingDoctor(false);
      });
  }

  function handlePatientNameFocus() {
    if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current);
    if (suggestions.length > 0) setShowSuggestions(true);
  }

  function handlePatientNameBlur() {
    // Pequeno atraso para permitir que o toque em um item da lista registre
    // antes do dropdown fechar (o blur do TextInput dispara antes do onPress).
    blurTimeoutRef.current = setTimeout(() => setShowSuggestions(false), BLUR_HIDE_DELAY_MS);
  }

  async function handleNext() {
    if (!patientName.trim() || !collectionDate.trim()) {
      setError(tc('auth.fillRequired'));
      return;
    }

    const patientData: PatientData = {
      patient_name: patientName.trim(),
      patient_birth_date: birthDate.trim() || undefined,
      collection_date: collectionDate.trim(),
      requesting_doctor: requestingDoctor.trim() || undefined,
    };
    if (showDocuments) {
      // Vazio é enviado como '' para o service normalizar para null (apaga o valor salvo).
      patientData.patient_cpf = cpf.trim();
      patientData.patient_sus_card = susCard.trim();
    }

    try {
      setIsSaving(true);
      setError(null);
      if (showDocuments) {
        validateCpf(patientData.patient_cpf);
        validateSusCard(patientData.patient_sus_card);
      }
      const extraPatch = getExtraPatch?.() ?? {};
      let saved = reportId
        ? await updateReport(reportId, { ...patientData, ...extraPatch })
        : await createReport(patientData, reportType);
      // Laudo novo: os campos extras vão num update logo depois da criação.
      if (!reportId && Object.values(extraPatch).some((v) => v != null)) {
        saved = await updateReport(saved.id, extraPatch);
      }

      if (!reportId) setReportId(saved.id);
      setPatientData({
        ...patientData,
        patient_cpf: saved.patient_cpf ?? undefined,
        patient_sus_card: saved.patient_sus_card ?? undefined,
      });
      setStep(2);
      router.push(nextRoute);
    } catch (err) {
      setError(err instanceof AppError ? err.message : tc('genericError'));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <View style={s.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <StepIndicator currentStep={1} totalSteps={totalSteps} />
        <Text style={s.title}>{t('steps.patient.title')}</Text>

        <View style={autocompleteStyles.wrapper}>
          <Input
            label={t('steps.patient.patientName')}
            required
            value={patientName}
            onChangeText={handlePatientNameChange}
            onFocus={handlePatientNameFocus}
            onBlur={handlePatientNameBlur}
            autoCapitalize="words"
            disabled={isSaving}
          />

          {prodoctorEnabled && showSuggestions && (isSearching || suggestions.length > 0) && (
            <View style={autocompleteStyles.dropdown}>
              {isSearching && suggestions.length === 0 && (
                <View style={autocompleteStyles.statusRow}>
                  <ActivityIndicator size="small" color={Colors.primary} />
                  <Text style={autocompleteStyles.statusText}>
                    {t('steps.patient.prodoctorSearching')}
                  </Text>
                </View>
              )}
              {suggestions.map((patient) => {
                const iso = parseProDoctorBirthDate(patient.dataNascimento);
                const birthLabel = iso ? formatDateBR(iso) : t('steps.patient.prodoctorNoBirthDate');
                return (
                  <TouchableOpacity
                    key={patient.codigo}
                    style={autocompleteStyles.item}
                    onPress={() => handleSelectPatient(patient)}
                    accessibilityRole="button"
                  >
                    <Text style={autocompleteStyles.itemName} numberOfLines={1}>
                      {patient.nome}
                    </Text>
                    <Text style={autocompleteStyles.itemMeta}>{birthLabel}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
        <DatePickerInput
          label={t('steps.patient.birthDate')}
          value={birthDate}
          onChange={setBirthDate}
          maximumDate={today()}
          disabled={isSaving}
        />
        <DatePickerInput
          label={t(dateLabelKey)}
          required
          value={collectionDate}
          onChange={setCollectionDate}
          maximumDate={today()}
          disabled={isSaving}
        />
        <Input
          label={t('steps.patient.requestingDoctor')}
          value={requestingDoctor}
          onChangeText={setRequestingDoctor}
          autoCapitalize="words"
          disabled={isSaving}
          helper={isLoadingDoctor ? t('steps.patient.prodoctorLoadingDoctor') : undefined}
        />
        {showDocuments && (
          <>
            <Input
              label={t('steps.patient.cpf')}
              value={cpf}
              onChangeText={setCpf}
              type="numeric"
              placeholder="000.000.000-00"
              disabled={isSaving}
            />
            <Input
              label={t('steps.patient.susCard')}
              value={susCard}
              onChangeText={setSusCard}
              type="numeric"
              placeholder="000 0000 0000 0000"
              disabled={isSaving}
            />
          </>
        )}

        {extraSection}

        {error && <MessageBox message={error} type="error" />}
      </ScrollView>

      <View style={s.nav}>
        <View style={s.spacer} />
        <TouchableOpacity style={s.nextButton} onPress={handleNext} disabled={isSaving}>
          <Text style={s.nextText}>{isSaving ? tc('loading') : t('nav.next')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const autocompleteStyles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    zIndex: 10,
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: -Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: Radius.md,
    maxHeight: 220,
    overflow: 'hidden',
    // Sombra discreta para destacar o dropdown sobre o conteúdo abaixo dele
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
    zIndex: 20,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  statusText: {
    fontSize: 13,
    fontFamily: Typography.body,
    color: Colors.textMuted,
  },
  item: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceMuted,
  },
  itemName: {
    fontSize: 15,
    fontFamily: Typography.bodyMedium,
    color: Colors.text,
  },
  itemMeta: {
    fontSize: 12,
    fontFamily: Typography.body,
    color: Colors.textMuted,
    marginTop: 2,
  },
});

