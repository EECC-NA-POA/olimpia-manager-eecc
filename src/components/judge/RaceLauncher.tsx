import { getHeatSettings, getTimeField } from '@/lib/scoring';
import { DefaultScores } from './DefaultScores';
import type { LauncherProps } from './launchers';
import { HeatScores } from './race/HeatScores';

/** Corrida e natação: com raias, a página das baterias. Sem elas, a de todas as modalidades. */
export function RaceLauncher(props: LauncherProps) {
  const { modelFields: fields } = props.context;
  const { enabled, lanes } = getHeatSettings(fields);
  return enabled && lanes > 0 && getTimeField(fields) ? <HeatScores {...props} /> : <DefaultScores {...props} />;
}
