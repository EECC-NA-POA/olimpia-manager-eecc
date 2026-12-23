import type { TournamentGame } from '@/lib/games';
import { toSentence } from '@/lib/planText';
import { getPart } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { Paper, PaperPage } from '../PlanSheets';
import type { GamesPlan } from './useGamesPlan';
import { describeOpenSlot } from './words';

/** Linhas a mais, para o jogo que não estava marcado */
const EXTRA_ROWS = 2;
const cellClass = 'border border-gray-500 px-2';

interface GameSheetsProps {
  games: GamesPlan;
  title: string;
  printedAt: Date;
}

/** Para anotar à mão: na quadra, uma linha por jogo; na mesa e no tatame, uma folha para cada um, na ordem dos jogos */
export function GameSheets({ games, title, printedAt }: GameSheetsProps) {
  const { rules, noun, tournament, plan, byId, getName, getLabel, describeGroup } = games;
  const { sport: { family, place, moves, tie, tieLabel }, format: { melhor_de, tempos } } = rules;
  const isCourt = family === 'court';
  const part = getPart(rules);
  const hasTie = tie === 'penalties' && tournament.games.some(({ phase }) => phase);
  const columns = moves ? ['Quem ganhou', 'Como ganhou']
    : tempos ? ['Placar', ...(hasTie ? [tieLabel!] : [])]
    : Array.from({ length: melhor_de }, (_, index) => `${index + 1}${part.isMasculine ? 'º' : 'ª'} ${part.one}`);
  const sideHeaders = moves ? [rules.venue === 'judo' ? 'De branco' : 'De vermelho', 'De azul'] : isCourt ? ['Equipe', 'Equipe'] : ['Quem joga', 'Contra'];
  const headers = [toSentence(noun.one), ...(isCourt ? [toSentence(place.one)] : []), '', sideHeaders[0], ...columns, sideHeaders[1]];
  const pages = isCourt ? [{ heading: '', own: tournament.games }]
    : Array.from({ length: plan!.size / 2 }, (_, index) => ({ heading: `${toSentence(place.one)} ${index + 1}`, own: tournament.games.filter(({ court }) => court === index + 1) }));

  const describeSide = ({ sides, result }: TournamentGame, index: number) => {
    const { id, slot } = sides[index];
    if (!id) return <span className="text-xs">{describeOpenSlot(rules, slot)}:</span>;
    const { number, members, branchName } = byId.get(id) ?? {};
    return (
      <span className={cn(result?.winner === index && 'font-bold')}>
        {number && `Nº ${number} `}{members ? getLabel(id) : getName(id)}{!members && branchName && <span className="block text-xs">{branchName}</span>}
      </span>
    );
  };
  const listScores = ({ result }: Partial<TournamentGame>) => moves
    ? [result && result.winner !== null ? getLabel(result.ids[result.winner]) : '', result?.move ?? '']
    : tempos ? [result ? result.score.join(' x ') : 'x', ...(hasTie ? [result?.penalties?.join(' x ') ?? ''] : [])]
    : columns.map((_, index) => result?.sets?.[index]?.join(' x ') ?? 'x');

  return (
    <Paper isLandscape={columns.length > 3}>
      {pages.filter(({ own }) => own.length > 0).map(({ heading, own }) => (
        <PaperPage key={heading} title={title} heading={heading} printedAt={printedAt}>
          <table className="w-full border-collapse text-left text-[15px] leading-tight">
            <thead><tr>{headers.map((header, index) => <th key={index} className={cn(cellClass, 'py-1', columns.includes(header) && 'text-center')}>{header}</th>)}</tr></thead>
            <tbody>
              {[...own, ...Array.from({ length: EXTRA_ROWS }, () => null)].map((game, row) => {
                const cells = game
                  ? [game.number, ...(isCourt ? [game.court] : []), game.phase ?? (plan!.groups!.length > 1 ? toSentence(describeGroup(game.group)) : '')]
                  : ['', ...(isCourt ? [''] : []), ''];
                return (
                  <tr key={row} style={{ breakInside: 'avoid' }}>
                    {cells.map((cell, index) => <td key={index} className={cn(cellClass, 'h-12', index === 0 && 'text-lg font-bold')}>{cell}</td>)}
                    <td className={cn(cellClass, 'min-w-32')}>{game && describeSide(game, 0)}</td>
                    {listScores(game ?? {}).map((score, index) => <td key={index} className={cn(cellClass, 'min-w-20 text-center')}>{score}</td>)}
                    <td className={cn(cellClass, 'min-w-32')}>{game && describeSide(game, 1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </PaperPage>
      ))}
    </Paper>
  );
}
