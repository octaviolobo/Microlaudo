import { useMemo, useState } from 'react';
import { ScrollView, View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { StepIndicator } from '@/components/report/StepIndicator';
import { ScoreReference } from '@/components/report/microscopy/ScoreReference';
import { Button, Checkbox, MessageBox, Select } from '@/components/ui';
import { useReportStore } from '@/stores/reportStore';
import { updateReport } from '@/services/reports';
import { AppError } from '@/lib/errors';
import {
  CIBLEY_CRITERIA,
  evaluateCibley,
  hasAnyCibleyCriterion,
  resolveCibleyCriteria,
  suggestCibleyCriteria,
  type CibleyCriterion,
} from '@/lib/cibley';
import {
  DONDERS_ITEMS,
  calculateDondersScore,
  hasAnyDondersItem,
  resolveDondersItems,
  suggestDondersItems,
  type DondersItem,
} from '@/lib/donders';
import { createDefaultMicroscopyContent, microscopyContentColumn } from '@/lib/microscopyContent';
import { cibleyResultText, dondersResultText } from '@/lib/microscopyText';
import { Colors, Radius, Typography, Spacing } from '@/constants/theme';
import { stepStyles as s } from '@/components/report/stepStyles';

import type { CibleyCriteria, DondersItems, DondersPoints } from '@/types/microscopy';

// Rótulo e opções (0, 1, 2 pontos) de cada item do escore de Donders.
const DONDERS_ITEM_OPTIONS: Record<DondersItem, { label: string; options: [string, string, string] }> = {
  lactobacillary_grade: {
    label: 'Grau lactobacilar',
    options: ['I ou IIa', 'IIb', 'III'],
  },
  leukocytes: {
    label: 'Leucócitos',
    options: ['≤ 10 por campo', '> 10 por campo e ≤ 10 por célula epitelial', '> 10 por célula epitelial'],
  },
  toxic_leukocytes: {
    label: 'Leucócitos tóxicos',
    options: ['Nenhum ou esporádicos', '≤ 50% dos leucócitos', '> 50% dos leucócitos'],
  },
  background_flora: {
    label: 'Flora de fundo',
    options: ['Inexpressiva ou citólise', 'Pequenos bacilos (coliformes)', 'Cocos ou cocos em cadeia'],
  },
  parabasal_cells: {
    label: 'Células parabasais',
    options: ['Nenhuma ou < 1%', '≤ 10%', '> 10%'],
  },
};

const CIBLEY_LABELS: Record<CibleyCriterion, string> = {
  ph_35_45: 'pH vaginal entre 3,5 e 4,5',
  increased_lactobacilli: 'Aumento do número de lactobacilos',
  cytolysis: 'Citólise (núcleos desnudos, restos citoplasmáticos)',
  few_leukocytes: 'Escassez de leucócitos',
  no_pathogens: 'Ausência de Trichomonas, Gardnerella (clue cells) e Candida',
  discharge: 'Quadro clínico compatível (corrimento, prurido, ardência, dispareunia ou disúria)',
};

function pointsOptions(item: DondersItem) {
  return DONDERS_ITEM_OPTIONS[item].options.map((text, points) => ({
    value: String(points),
    label: `${points} — ${text}`,
  }));
}

const EMPTY_DONDERS: DondersItems = {
  lactobacillary_grade: null,
  leukocytes: null,
  toxic_leukocytes: null,
  background_flora: null,
  parabasal_cells: null,
};

const EMPTY_CIBLEY: CibleyCriteria = {
  ph_35_45: null,
  increased_lactobacilli: null,
  cytolysis: null,
  few_leukocytes: null,
  no_pathogens: null,
  discharge: null,
};

// Step 5 da microscopia: escore de vaginite aeróbia (Donders) e critérios de Cibley &
// Cibley (vaginose citolítica). Os itens vêm sugeridos pelo que já foi preenchido na
// ficha (achados, pH, queixa); o médico confere e ajusta. Cada escore só vai para o
// laudo se "Incluir no laudo" estiver marcado.
export function ExtraScoresScreen() {
  const { t } = useTranslation('report');
  const { t: tc } = useTranslation('common');

  const reportId = useReportStore((state) => state.reportId);
  const currentReport = useReportStore((state) => state.currentReport);
  const content = useReportStore((state) => state.microscopyContent) ?? createDefaultMicroscopyContent();
  const setMicroscopyContent = useReportStore((state) => state.setMicroscopyContent);
  const setStep = useReportStore((state) => state.setStep);

  const suggestedDonders = useMemo(
    () =>
      suggestDondersItems(
        {
          lactobacilli: currentReport?.lactobacilli,
          cocci: currentReport?.cocci,
          coccobacilliGramPos: currentReport?.coccobacilli_gram_pos,
          coccobacilliGramNeg: currentReport?.coccobacilli_gram_neg,
        },
        content.findings,
      ),
    [currentReport, content.findings],
  );
  const suggestedCibley = useMemo(
    () =>
      suggestCibleyCriteria({
        phValue: currentReport?.amsel_ph_value,
        lactobacilli: currentReport?.lactobacilli,
        leukocytes: currentReport?.leukocytes,
        trichomonas: currentReport?.trichomonas,
        clueCells: currentReport?.clue_cells,
        fungalElements: currentReport?.fungal_elements,
        content,
      }),
    [currentReport, content],
  );

  // Já salvo = incluído no laudo. Sem nada salvo, só vem marcado quando a ficha sugere o
  // escore completo (Donders com os 5 itens; Cibley com os 6 critérios presentes), para
  // não encher todo laudo de escore parcial. O médico marca à mão quando quiser.
  const [includeDonders, setIncludeDonders] = useState(
    hasAnyDondersItem(content.donders) || calculateDondersScore(suggestedDonders) !== null,
  );
  const [includeCibley, setIncludeCibley] = useState(
    hasAnyCibleyCriterion(content.cibley) || evaluateCibley(suggestedCibley).compatible,
  );
  const [donders, setDonders] = useState<DondersItems>(() => resolveDondersItems(content.donders, suggestedDonders));
  const [cibley, setCibley] = useState<CibleyCriteria>(() => resolveCibleyCriteria(content.cibley, suggestedCibley));

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dondersResult = calculateDondersScore(donders);
  // Critério não avaliado conta como ausente na tela (checkbox desmarcado).
  const cibleyForSave: CibleyCriteria = Object.fromEntries(
    CIBLEY_CRITERIA.map((c) => [c, cibley[c] ?? false]),
  ) as CibleyCriteria;
  const cibleyResult = evaluateCibley(cibleyForSave);

  function handleRecalculate() {
    setDonders(resolveDondersItems(EMPTY_DONDERS, suggestedDonders));
    setCibley(resolveCibleyCriteria(EMPTY_CIBLEY, suggestedCibley));
  }

  async function handleNext() {
    if (!reportId) return;
    const next = {
      ...content,
      donders: includeDonders ? donders : EMPTY_DONDERS,
      cibley: includeCibley ? cibleyForSave : EMPTY_CIBLEY,
    };
    try {
      setIsSaving(true);
      setError(null);
      await updateReport(reportId, { content: microscopyContentColumn(next) });
      setMicroscopyContent({ donders: next.donders, cibley: next.cibley });
      setStep(6);
      router.push('/report/conclusion');
    } catch (err) {
      setError(err instanceof AppError ? err.message : tc('genericError'));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <View style={s.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <StepIndicator currentStep={5} />
        <Text style={s.title}>{t('steps.extraScores.title')}</Text>
        <Text style={styles.intro}>
          Dois escores opcionais, que complementam o Nugent e o Amsel. Os itens já vêm preenchidos com o que
          você marcou na ficha. Confira cada um e escolha se ele entra no laudo.
        </Text>
        <Button
          label="Sugerir de novo pela ficha"
          onPress={handleRecalculate}
          variant="secondary"
          size="sm"
          disabled={isSaving}
        />

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Escore de Donders (vaginite aeróbia)</Text>
          <Text style={styles.what}>
            <Text style={styles.whatLabel}>O que é: </Text>
            avalia sinais de vaginite aeróbia, a inflamação com flora aeróbia (cocos, bacilos coliformes) no
            lugar dos lactobacilos.
          </Text>
          <Text style={styles.what}>
            <Text style={styles.whatLabel}>Como marcar: </Text>
            exame a fresco, de preferência em contraste de fase, campo de 400x. São 5 itens de 0 a 2 pontos.
            Soma abaixo de 3: sem sinais; 3 a 4: leve; 5 a 6: moderada; 7 ou mais: grave. No Gram, os
            leucócitos tóxicos não são avaliáveis com segurança.
          </Text>
          <ScoreReference score="donders" />
          {DONDERS_ITEMS.map((item) => (
            <Select
              key={item}
              label={DONDERS_ITEM_OPTIONS[item].label}
              value={donders[item] === null ? '' : String(donders[item])}
              onValueChange={(v) => {
                setDonders((prev) => ({ ...prev, [item]: v === '' ? null : (Number(v) as DondersPoints) }));
                setIncludeDonders(true);
              }}
              options={pointsOptions(item)}
              placeholder="Escolha"
              disabled={isSaving}
            />
          ))}
          <MessageBox
            type={dondersResult && dondersResult.classification !== 'none' ? 'warning' : 'info'}
            message={dondersResult ? dondersResultText(dondersResult) : 'Preencha os cinco itens para calcular o escore.'}
          />
          <View style={styles.includeBox}>
            <Checkbox
              label="Incluir o escore de Donders no laudo"
              value={includeDonders}
              onValueChange={setIncludeDonders}
              disabled={isSaving}
            />
            {!includeDonders && <Text style={styles.includeHint}>Desmarcado, o escore não aparece no PDF.</Text>}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Critérios de Cibley & Cibley (vaginose citolítica)</Text>
          <Text style={styles.what}>
            <Text style={styles.whatLabel}>O que é: </Text>
            ajuda a reconhecer a vaginose citolítica, em que o excesso de lactobacilos destrói as células
            epiteliais (citólise). É uma entidade ainda discutida na literatura.
          </Text>
          <Text style={styles.what}>
            <Text style={styles.whatLabel}>Como marcar: </Text>
            marque os critérios presentes. Com os 6 marcados, os achados são compatíveis com vaginose citolítica.
          </Text>
          <ScoreReference score="cibley" />
          {CIBLEY_CRITERIA.map((criterion) => (
            <Checkbox
              key={criterion}
              label={CIBLEY_LABELS[criterion]}
              value={cibley[criterion] === true}
              onValueChange={(checked) => {
                setCibley((prev) => ({ ...prev, [criterion]: checked }));
                setIncludeCibley(true);
              }}
              disabled={isSaving}
            />
          ))}
          <MessageBox type={cibleyResult.compatible ? 'warning' : 'info'} message={cibleyResultText(cibleyResult)} />
          <View style={styles.includeBox}>
            <Checkbox
              label="Incluir os critérios de Cibley no laudo"
              value={includeCibley}
              onValueChange={setIncludeCibley}
              disabled={isSaving}
            />
            {!includeCibley && <Text style={styles.includeHint}>Desmarcado, os critérios não aparecem no PDF.</Text>}
          </View>
        </View>

        {error && <MessageBox message={error} type="error" />}
      </ScrollView>

      <View style={s.nav}>
        <TouchableOpacity style={s.backButton} onPress={() => router.back()}>
          <Text style={s.backText}>{t('nav.back')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.nextButton} onPress={handleNext} disabled={isSaving}>
          <Text style={s.nextText}>{isSaving ? tc('loading') : t('nav.next')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default ExtraScoresScreen;

const styles = StyleSheet.create({
  intro: {
    fontSize: 14,
    fontFamily: Typography.body,
    color: Colors.textMuted,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: Typography.headingSemiBold,
    color: Colors.foreground,
    marginBottom: 4,
  },
  card: {
    marginTop: Spacing.lg,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.surface,
  },
  what: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: Typography.body,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  whatLabel: {
    fontFamily: Typography.bodyBold,
  },
  includeBox: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  includeHint: {
    fontSize: 12,
    fontFamily: Typography.body,
    color: Colors.textMuted,
  },
});
