import { PatientStep } from '@/components/report/PatientStep';
import { ClinicalContextForm } from '@/components/report/microscopy/ClinicalContextForm';
import { MICROSCOPY_TOTAL_STEPS } from '@/constants/microscopy-options';
import { microscopyContentColumn } from '@/lib/microscopyContent';
import { useReportStore } from '@/stores/reportStore';

export function PatientScreen() {
  return (
    <PatientStep
      reportType="microscopia"
      nextRoute="/report/photos"
      totalSteps={MICROSCOPY_TOTAL_STEPS}
      extraSection={<ClinicalContextForm />}
      getExtraPatch={() => ({ content: microscopyContentColumn(useReportStore.getState().microscopyContent) })}
    />
  );
}

export default PatientScreen;
