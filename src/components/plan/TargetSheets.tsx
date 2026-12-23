import { useEffect } from 'react';
import { format } from 'date-fns';
import { createPortal } from 'react-dom';
import { getHeatNumbers, getHeatRunners, listLanes } from '@/lib/heats';
import { describeTurn, toSentence } from '@/lib/planText';
import { getPositionLabel, getShotKeys, getStations, getTargetText, getTargetWords, isBowling, readLane, type TargetRules } from '@/lib/targets';
import type { SheetsProps } from './board';

/** Com mais séries, as linhas afinam para a turma do alvo caber em uma folha */
const getRowHeight = (rounds: number, isStacked: boolean) => Math.min(30, Math.floor((isStacked ? 330 : 760) / (rounds + 2)));

/** Uma folha por alvo e turno, com um quadro por pessoa, para anotar à mão. Só existe no papel. */
export function TargetSheets({ rules, title, printedAt, runners, entrants, plan }: SheetsProps & { rules: TargetRules }) {
  useEffect(() => { window.print(); }, []);

  const text = getTargetText(rules);
  const words = getTargetWords(rules.venue, rules.shots);
  const turns = getHeatNumbers(runners);
  const byId = new Map(entrants.map(entrant => [entrant.id, entrant]));
  const hasShots = !!getShotKeys(rules);
  const columns = !hasShots ? [] : isBowling(rules) ? ['1ª bola', '2ª bola', '3ª bola'] : listLanes(rules.shots).map(String);
  const cell = 'border border-gray-500 px-1 text-center';

  return createPortal(
    <div className="hidden print:block">
      <style>{'@media print { #root { display: none } @page { margin: 1.2cm; size: A4 portrait } }'}</style>
      {turns.flatMap(turn => getStations(rules).flatMap(station => {
        const people = getHeatRunners(runners, turn).filter(({ lane }) => lane !== null && station.lanes.includes(lane));
        if (people.length === 0) return [];
        const isWide = station.lanes.length === 1 || columns.length > 7;
        const rowHeight = getRowHeight(rules.rounds, station.lanes.length > 2 && !isWide);
        const time = plan?.times?.[turn];
        return (
          <section key={`${turn}-${station.key}`} className="text-black" style={{ breakAfter: 'page' }}>
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="flex justify-between text-lg">
              <strong>
                {toSentence([turns.length > 1 && `${describeTurn(text, turn)} de ${turns.length}`, time, station.label].filter(Boolean).join(', '))}
              </strong>
              <span>Impresso em {format(printedAt, "dd/MM 'às' HH:mm")}</span>
            </p>
            <div className={`mt-3 grid gap-x-5 gap-y-4 ${isWide ? '' : 'grid-cols-2'}`}>
              {station.lanes.map(lane => {
                const runner = people.find(person => person.lane === lane);
                const person = runner && byId.get(runner.id);
                const { target, position } = readLane(lane);
                return (
                  <div key={lane} style={{ breakInside: 'avoid' }}>
                    <p className="flex items-center gap-2">
                      <strong className="grid h-8 min-w-8 place-items-center rounded-full border-2 border-black px-1 text-lg">
                        {rules.perTarget === 1 ? target : getPositionLabel(rules.venue, position)}
                      </strong>
                      <span className="min-w-0 flex-1 border-b border-gray-500 leading-tight">
                        <strong className="block truncate">{person?.name ?? '\u00A0'}</strong>
                        <span className="block truncate text-sm">{[person?.number && `Nº ${person.number}`, person?.branchName].filter(Boolean).join(', ') || '\u00A0'}</span>
                      </span>
                    </p>
                    <table className="mt-1.5 w-full table-fixed border-collapse text-sm">
                      <thead>
                        <tr>
                          <th className={`${cell} w-[4.5rem] text-left`}>{toSentence(words.round.one)}</th>
                          {columns.map(column => <th key={column} className={cell}>{column}</th>)}
                          <th className={`${cell} ${hasShots ? 'w-14' : ''}`}>{hasShots ? 'Soma' : 'Pontos'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {listLanes(rules.rounds).map(round => (
                          <tr key={round} style={{ height: rowHeight }}>
                            <td className={`${cell} text-left`}>{round}ª</td>
                            {columns.map((column, index) => (
                              <td key={column} className={`${cell} ${isBowling(rules) && index === 2 && round < rules.rounds ? 'bg-gray-200' : ''}`} />
                            ))}
                            <td className={cell} />
                          </tr>
                        ))}
                        <tr style={{ height: rowHeight }}>
                          <td className={`${cell} text-left font-bold`} colSpan={columns.length + 1}>Total</td>
                          <td className={cell} />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
            <p className="mt-5">Juiz: ______________________________</p>
          </section>
        );
      }))}
    </div>,
    document.body,
  );
}
