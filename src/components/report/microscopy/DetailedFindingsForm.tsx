import { Input, Select } from '@/components/ui';
import {
  ACCESSORY_FLORAS,
  AMOUNTS,
  CYTOLYSIS_LEVELS,
  FLORA_AMOUNTS,
  FUNGAL_FORMS,
  LACTOBACILLARY_GRADES,
  LEUKOCYTE_COUNTS,
  OTHER_ELEMENTS,
  PARABASAL_PROPORTIONS,
  SAMPLE_ADEQUACIES,
  TOXIC_LEUKOCYTES,
  selectOptions,
} from '@/constants/microscopy-options';
import { createDefaultMicroscopyContent, isMicroscopyContentEmpty } from '@/lib/microscopyContent';
import { useReportStore } from '@/stores/reportStore';

import { ChipGroup } from './ChipGroup';
import { CollapsibleSection } from './CollapsibleSection';

import type { MicroscopyDetailedFindings } from '@/types/microscopy';

// Opção vazia no topo dos selects: volta o campo para "não informado".
const NOT_INFORMED = { value: '', label: 'Não informado' };

function withEmpty<V extends string>(list: { value: V; label: string }[]) {
  return [NOT_INFORMED, ...list];
}

// Achados detalhados (Step 4). Também alimentam as sugestões do escore de Donders e dos
// critérios de Cibley. Salvos em reports.content.findings.
export function DetailedFindingsForm({ disabled = false }: { disabled?: boolean }) {
  const content = useReportStore((s) => s.microscopyContent) ?? createDefaultMicroscopyContent();
  const setMicroscopyContent = useReportStore((s) => s.setMicroscopyContent);
  const f = content.findings;

  function patch(p: Partial<MicroscopyDetailedFindings>) {
    setMicroscopyContent({ findings: { ...f, ...p } });
  }

  // Select devolve string; '' = não informado.
  function selectValue<K extends keyof MicroscopyDetailedFindings>(key: K) {
    return (value: string) => patch({ [key]: value === '' ? null : value } as Partial<MicroscopyDetailedFindings>);
  }

  return (
    <CollapsibleSection
      title="Achados detalhados (opcional)"
      subtitle="Amostra, células, citólise, flora acessória, leucócitos, fungos e outros"
      initiallyOpen={!isMicroscopyContentEmpty({ ...createDefaultMicroscopyContent(), findings: f })}
    >
      <ChipGroup
        label="Adequação da amostra"
        options={selectOptions(SAMPLE_ADEQUACIES)}
        value={f.sample_adequacy}
        onChange={(sample_adequacy) => patch({ sample_adequacy })}
        disabled={disabled}
      />
      <Select
        label="Grau lactobacilar"
        value={f.lactobacillary_grade ?? ''}
        onValueChange={selectValue('lactobacillary_grade')}
        options={withEmpty(selectOptions(LACTOBACILLARY_GRADES))}
        disabled={disabled}
      />
      <ChipGroup
        label="Células superficiais"
        options={selectOptions(AMOUNTS)}
        value={f.superficial_cells}
        onChange={(superficial_cells) => patch({ superficial_cells })}
        disabled={disabled}
      />
      <ChipGroup
        label="Células intermediárias"
        options={selectOptions(AMOUNTS)}
        value={f.intermediate_cells}
        onChange={(intermediate_cells) => patch({ intermediate_cells })}
        disabled={disabled}
      />
      <ChipGroup
        label="Células parabasais (proporção)"
        options={selectOptions(PARABASAL_PROPORTIONS)}
        value={f.parabasal_cells}
        onChange={(parabasal_cells) => patch({ parabasal_cells })}
        disabled={disabled}
      />
      <ChipGroup
        label="Citólise"
        options={selectOptions(CYTOLYSIS_LEVELS)}
        value={f.cytolysis}
        onChange={(cytolysis) => patch({ cytolysis })}
        disabled={disabled}
      />
      <Select
        label="Flora acessória"
        value={f.accessory_flora ?? ''}
        onValueChange={(value) =>
          patch({
            accessory_flora: value === '' ? null : (value as MicroscopyDetailedFindings['accessory_flora']),
            // Sem flora acessória não há quantidade.
            ...(value === '' || value === 'ausente' ? { accessory_flora_amount: null } : {}),
          })
        }
        options={withEmpty(selectOptions(ACCESSORY_FLORAS))}
        disabled={disabled}
      />
      {f.accessory_flora && f.accessory_flora !== 'ausente' && (
        <ChipGroup
          label="Quantidade da flora acessória"
          options={selectOptions(FLORA_AMOUNTS)}
          value={f.accessory_flora_amount}
          onChange={(accessory_flora_amount) => patch({ accessory_flora_amount })}
          disabled={disabled}
        />
      )}
      <Select
        label="Leucócitos (campo de 400x)"
        value={f.leukocyte_count ?? ''}
        onValueChange={selectValue('leukocyte_count')}
        options={withEmpty(selectOptions(LEUKOCYTE_COUNTS))}
        disabled={disabled}
      />
      <Select
        label="Leucócitos tóxicos"
        value={f.toxic_leukocytes ?? ''}
        onValueChange={selectValue('toxic_leukocytes')}
        options={withEmpty(selectOptions(TOXIC_LEUKOCYTES))}
        disabled={disabled}
      />
      <ChipGroup
        multiple
        label="Elementos fúngicos"
        options={selectOptions(FUNGAL_FORMS)}
        value={f.fungal_forms}
        onChange={(fungal_forms) => patch({ fungal_forms })}
        disabled={disabled}
      />
      <ChipGroup
        multiple
        label="Outros elementos"
        options={selectOptions(OTHER_ELEMENTS)}
        value={f.other_elements}
        onChange={(other_elements) => patch({ other_elements })}
        disabled={disabled}
      />
      <Input
        label="Observações"
        value={f.notes}
        onChangeText={(notes) => patch({ notes })}
        multiline
        numberOfLines={2}
        disabled={disabled}
      />
    </CollapsibleSection>
  );
}

export default DetailedFindingsForm;
