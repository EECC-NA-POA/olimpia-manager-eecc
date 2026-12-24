import type { Entrant } from '@/hooks/useEntrants';
import { type Color, getBoard, getColor } from '@/lib/boardGames';
import { getHeatNumbers, getHeatRunners } from '@/lib/heats';
import type { SheetsProps } from './board';
import { Paper, PaperPage } from './PlanSheets';
import { bit, t, tAs } from '@/i18n/t';

/** Linhas a mais, para escrever quem chegou na hora */
const EXTRA_ROWS = 2;

const Person = ({ person }: { person?: Entrant }) => (
  <td className="border border-gray-500 px-2 py-1">
    {person && (
      <>
        <span className="block font-semibold leading-tight">{person.name}</span>
        <span className="block text-sm leading-tight">{[person.number && t`Nº ${person.number}`, person.branchName].filter(Boolean).join(', ')}</span>
      </>
    )}
  </td>
);

/** A rodada 1 no papel, uma linha por mesa: o juiz marca quem ganhou e depois passa para o celular */
export function ChessSheets({ title, printedAt, runners, entrants }: SheetsProps) {
  const turns = getHeatNumbers(runners);
  return (
    <Paper>
      {turns.map(turn => {
        const seated = getHeatRunners(runners, turn);
        const tables = [...new Set(seated.flatMap(({ lane }) => lane === null ? [] : getBoard(lane)))].sort((a, b) => a - b);
        const find = (table: number, color: Color) => {
          const runner = seated.find(({ lane }) => lane !== null && getBoard(lane) === table && getColor(lane) === color);
          return entrants.find(({ id }) => id === runner?.id);
        };
        return (
          <PaperPage key={turn} title={title} heading={t`Rodada 1${turns.length > 1 ? bit`, turno ${turn} de ${turns.length}` : bit``}`} printedAt={printedAt}>
            <table className="w-full border-collapse text-left">
              <thead>
                <tr>{[t('Mesa'), t('Brancas'), t('Pretas'), t('Quem ganhou')].map(header => <th key={header} className="border border-gray-500 px-2 py-1">{header}</th>)}</tr>
              </thead>
              <tbody>
                {[...tables, ...Array.from({ length: EXTRA_ROWS }, () => null)].map((table, index) => (
                  <tr key={index} className="h-14" style={{ breakInside: 'avoid' }}>
                    <td className="w-14 border border-gray-500 px-2 text-center text-2xl font-bold">{table}</td>
                    <Person person={table === null ? undefined : find(table, 'white')} />
                    <Person person={table === null ? undefined : find(table, 'black')} />
                    <td className="w-60 whitespace-nowrap border border-gray-500 px-2 text-sm">
                      {[t('Brancas'), tAs('xadrez')`Empate`, t('Pretas')].map(result => (
                        <span key={result} className="mr-2 inline-flex items-center gap-1"><span className="inline-block h-4 w-4 border-2 border-black" />{result}</span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3">{t('Marque quem ganhou ou o empate. Quem fica sozinho na mesa folga e ganha 1 ponto.')}</p>
          </PaperPage>
        );
      })}
    </Paper>
  );
}
