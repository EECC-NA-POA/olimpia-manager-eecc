import { HEAT_TEXT, type PlanText } from '@/lib/planText';
import type { SheetsProps } from './board';
import { PlanSheets } from './PlanSheets';

export const START_TEXT: PlanText = { ...HEAT_TEXT, turn: { one: 'largada', many: 'largadas' } };

/** A lista de cada largada, em ordem de número: na chegada é pelo número que se procura */
export function StartSheets({ text, runners, entrants, ...props }: SheetsProps & { text: PlanText }) {
  const numbers = new Map(entrants.map(({ id, number }) => [id, Number(number) || Infinity]));
  return (
    <PlanSheets
      {...props}
      text={text}
      entrants={entrants}
      runners={[...runners].sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)! || 0)}
      columns={['Tempo', 'Observação']}
    />
  );
}
