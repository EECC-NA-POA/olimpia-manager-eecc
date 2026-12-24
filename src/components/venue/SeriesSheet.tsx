import type { CSSProperties } from 'react';
import { listLanes } from '@/lib/heats';
import { getTargetWords, type TargetRules } from '@/lib/targets';
import '@/styles/board.css';
import '@/styles/boards/range.css';
import { getShotPaint } from './shotPaint';
import { TargetFace } from './TargetFace';
import { t } from '@/i18n/t';

type SheetRules = Pick<TargetRules, 'venue' | 'rounds' | 'shots' | 'values'>;

/** Um exemplo de cada prova, para a primeira linha não ficar vazia */
function getSample({ venue, shots, values }: SheetRules): string[] {
  if (venue === 'bowling') return shots === 1 ? [] : ['7', '2'];
  if (venue === 'pegs') return Array.from({ length: shots }, (_, index) => index === shots - 1 && shots > 1 ? '0' : String(values?.at(-1 - (index % values.length)) ?? 1));
  return (venue === 'range' ? ['10', '9', '9', '8', '8', '7', '6', '5', '4', '3'] : ['X', '9', '9', '8', '7', '5']).slice(0, shots);
}

/** O alvo com as flechas de uma série e, ao lado, a folha: uma linha por série e um quadrinho por flecha */
export function SeriesSheet(rules: SheetRules) {
  const { venue, rounds, shots, values } = rules;
  const { round, shot } = getTargetWords(venue, shots);
  const sample = venue ? getSample(rules) : [];
  return (
    <div
      className="range-sheet"
      style={{ '--rounds': rounds, '--shots': shots } as CSSProperties}
      role="img"
      aria-label={t`${rounds} ${rounds === 1 ? round.one : round.many}, com ${shots} ${shots === 1 ? shot.one : shot.many} em cada uma`}
    >
      <div className={`range-sheet-art board-range on-${venue ?? 'target'}`}><TargetFace venue={venue} shots={sample} values={values} /></div>
      {venue === 'bowling' ? <BowlingBoard rounds={rounds} shots={shots} /> : (
        <div className="range-sheet-page" aria-hidden>
          {Array.from({ length: rounds }, (_, row) => (
            <div key={row}>
              {Array.from({ length: shots }, (_, index) => <span key={index} style={row === 0 && sample[index] ? getShotPaint(venue, sample[index]) : undefined} />)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** O placar da pista: uma linha por partida ou, quando o juiz conta, um quadro por rodada, com a primeira já marcada */
const BowlingBoard = ({ rounds, shots }: Pick<SheetRules, 'rounds' | 'shots'>) => {
  const isCounted = shots === 2;
  return (
    <div className={`range-score ${isCounted ? 'is-counted' : ''}`} style={{ '--columns': isCounted ? Math.min(rounds, 5) : Math.ceil(rounds / 5) } as CSSProperties} aria-hidden>
      {listLanes(rounds).map(number => (
        <div key={number}>
          <span>{t`${number}ª`}</span>
          {isCounted && <i>{number === 1 && '7 2'}</i>}
          <b>{number === 1 && (isCounted ? 9 : rounds <= 10 && 148)}</b>
        </div>
      ))}
    </div>
  );
};
