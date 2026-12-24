import { type ReactNode, useState } from 'react';
import type { Score } from '@/lib/api/scores';
import { describeTurn, getPlanText } from '@/lib/planText';
import { FINAL_HEAT, getHeatSettings } from '@/lib/scoring';
import { getRulesKind } from '@/lib/scoringTemplates';
import type { CampoModelo } from '@/types/dynamicScoring';
import { HeatPicker } from './HeatPicker';
import { t } from '@/i18n/t';

interface HeatOptions {
  modelFields: CampoModelo[];
  scores: Score[];
  canEdit: boolean;
  onChange?: () => void;
}

/** Bateria escolhida na tela, para pessoas e para equipes */
export function useHeat({ modelFields, scores, canEdit, onChange }: HeatOptions) {
  const settings = getHeatSettings(modelFields);
  const text = getPlanText(modelFields);
  const scoredHeats = new Set(scores.map(({ heat }) => heat));
  // Desligar as baterias no modelo não pode esconder nota já lançada em uma delas
  const usesHeats = settings.enabled || [...scoredHeats].some(heat => heat !== null);
  const [chosenHeat, setChosenHeat] = useState<number | null>(() => {
    const regular = [...scoredHeats].filter((heat): heat is number => heat !== null && heat !== FINAL_HEAT);
    if (regular.length > 0) return Math.max(...regular);
    // Nota lançada antes de ligar as baterias: abrir em outra pareceria nota perdida
    if (scoredHeats.has(null)) return null;
    if (scoredHeats.has(FINAL_HEAT)) return FINAL_HEAT;
    return settings.enabled ? 1 : null;
  });
  const heat = usesHeats ? chosenHeat : null;

  /** Em que outras baterias a pessoa ou a equipe já tem nota */
  const getOtherHeats = (ownScores: Score[]) => {
    const heats = [...new Set(ownScores.map(score => score.heat))].filter(current => current !== heat);
    if (heats.length === 0) return null;
    return t`Já tem nota: ${heats.sort((a, b) => (a ?? 0) - (b ?? 0)).map(current => current === null ? t`sem ${text.turn.one}` : describeTurn(text, current)).join(', ')}`;
  };

  const picker: ReactNode = usesHeats && (
    <HeatPicker
      text={text}
      scoredHeats={scoredHeats}
      allowsFinal={settings.allowsFinal}
      // No arco e no boliche o número gravado é de alvos e pistas, e não de raias
      lanes={getRulesKind(modelFields) === 'race' ? settings.lanes : 0}
      canCreate={canEdit}
      value={heat}
      onChange={value => { setChosenHeat(value); onChange?.(); }}
    />
  );

  return { heat, heatLabel: heat === null ? null : describeTurn(text, heat), heatKey: settings.key, getOtherHeats, picker };
}
