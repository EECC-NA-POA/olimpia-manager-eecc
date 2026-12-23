import { getSavedStart } from '@/lib/raceStart';
import { getScoringFields, getTimeField } from '@/lib/scoring';
import { DefaultScores } from './DefaultScores';
import { FinishScores } from './finish/FinishScores';
import type { LauncherProps } from './launchers';

/** Corrida e natação: sem raias, a página da chegada. A regra de antes das perguntas fica com a tela de todas. */
export function RaceLauncher(props: LauncherProps) {
  const { modelFields: fields } = props.context;
  const wasAsked = !!getTimeField(fields) && getScoringFields(fields).some(({ metadados }) => metadados?.modelo);
  return wasAsked && getSavedStart(props.modality, fields) !== 'lanes' ? <FinishScores {...props} /> : <DefaultScores {...props} />;
}
