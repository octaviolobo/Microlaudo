import { Input } from '@/components/ui';
import {
  COLLECTION_SITES,
  COMPLAINTS,
  CYCLE_PHASES,
  HORMONAL_STATUSES,
  HORMONE_USES,
  selectOptions,
} from '@/constants/microscopy-options';
import { createDefaultMicroscopyContent, hasClinicalContext } from '@/lib/microscopyContent';
import { useReportStore } from '@/stores/reportStore';

import { ChipGroup } from './ChipGroup';
import { CollapsibleSection } from './CollapsibleSection';

import type { MicroscopyClinicalContext } from '@/types/microscopy';

// Contexto clínico da microscopia (Step 1): queixa, local da coleta e contexto hormonal.
// Opcional; salvo em reports.content.clinical junto com os dados da paciente.
export function ClinicalContextForm({ disabled = false }: { disabled?: boolean }) {
  const content = useReportStore((s) => s.microscopyContent) ?? createDefaultMicroscopyContent();
  const setMicroscopyContent = useReportStore((s) => s.setMicroscopyContent);
  const c = content.clinical;

  function patch(p: Partial<MicroscopyClinicalContext>) {
    const next = { ...c, ...p };
    // Fase do ciclo só no menacme.
    if (next.hormonal_status !== 'menacme') next.cycle_phase = null;
    setMicroscopyContent({ clinical: next });
  }

  return (
    <CollapsibleSection
      title="Contexto clínico (opcional)"
      subtitle="Queixa, local da coleta e contexto hormonal"
      initiallyOpen={hasClinicalContext(c)}
    >
      <ChipGroup
        multiple
        label="Queixa"
        options={selectOptions(COMPLAINTS)}
        value={c.complaints}
        onChange={(complaints) => patch({ complaints })}
        disabled={disabled}
      />
      <Input
        label="Detalhes da queixa"
        value={c.complaint_notes}
        onChangeText={(complaint_notes) => patch({ complaint_notes })}
        disabled={disabled}
      />
      <ChipGroup
        label="Local da coleta"
        options={selectOptions(COLLECTION_SITES)}
        value={c.collection_site}
        onChange={(collection_site) => patch({ collection_site })}
        disabled={disabled}
      />
      <ChipGroup
        label="Contexto hormonal"
        options={selectOptions(HORMONAL_STATUSES)}
        value={c.hormonal_status}
        onChange={(hormonal_status) => patch({ hormonal_status })}
        disabled={disabled}
      />
      {c.hormonal_status === 'menacme' && (
        <ChipGroup
          label="Fase do ciclo"
          options={selectOptions(CYCLE_PHASES)}
          value={c.cycle_phase}
          onChange={(cycle_phase) => patch({ cycle_phase })}
          disabled={disabled}
        />
      )}
      <ChipGroup
        label="Uso de hormônio"
        options={selectOptions(HORMONE_USES)}
        value={c.hormone_use}
        onChange={(hormone_use) => patch({ hormone_use })}
        disabled={disabled}
      />
    </CollapsibleSection>
  );
}

export default ClinicalContextForm;
