import { getAskedStart } from '@/lib/raceStart';
import { getTimeField } from '@/lib/scoring';
import { DefaultScores } from './DefaultScores';
import { FinishScores } from './finish/FinishScores';
import type { LauncherProps } from './launchers';

/** Corrida e natação: sem raias, a página da chegada. A regra de antes das perguntas fica com a tela de todas. */
export function RaceLauncher(props: LauncherProps) {
  const { modelFields: fields } = props.context;
  const start = getAskedStart(fields);
  return start && start !== 'lanes' && getTimeField(fields) ? <FinishScores {...props} /> : <DefaultScores {...props} />;
}
