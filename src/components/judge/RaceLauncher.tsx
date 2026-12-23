import { getAskedStart } from '@/lib/raceStart';
import { getHeatSettings, getTimeField, hasExtraFields } from '@/lib/scoring';
import { DefaultScores } from './DefaultScores';
import { FinishScores } from './finish/FinishScores';
import type { LauncherProps } from './launchers';
import { HeatScores } from './race/HeatScores';

/** Corrida e natação: com raias, a página das baterias; sem elas, a da chegada. A regra de antes das perguntas fica com a tela de todas. */
export function RaceLauncher(props: LauncherProps) {
  const { modelFields: fields } = props.context;
  const { enabled, lanes } = getHeatSettings(fields);
  const time = getTimeField(fields);
  if (!time) return <DefaultScores {...props} />;
  // A tela da bateria só pede o tempo: com mais algum campo, fica a ficha, que tem todos
  if (enabled && lanes > 0) return hasExtraFields(fields, time.chave_campo) ? <DefaultScores {...props} /> : <HeatScores {...props} />;
  return getAskedStart(fields) ? <FinishScores {...props} /> : <DefaultScores {...props} />;
}
