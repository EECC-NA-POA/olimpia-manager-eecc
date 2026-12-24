import { getGroupLetter, type PlayedGame, type TournamentGame } from '@/lib/games';
import { getGameVerb, getPartLabel } from '@/lib/gameText';
import { countNoun, getSuitNames, toSentence } from '@/lib/planText';
import { getPart } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { Paper, PaperSheet, PaperTitle } from '../PlanSheets';
import type { GamesPlan } from './useGamesPlan';
import { REASONS, toText } from './words';
import { bit, t, tAs } from '@/i18n/t';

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
  const { rules, noun, isTeam, tournament, plan, byId, getName, getLabel } = games;
  const { sport: { family, place, unit, moves, tie, tieLabel, options }, format: { melhor_de, tempos } } = rules;
  const isCourt = family === 'court';
  /** Com um grupo só, todo jogo é dele */
  const hasStage = plan!.groups?.length !== 1;
  const part = getPart(rules);
  /** Um placar por jogo. A puxada do cabo não tem pontos: anota quantas cada equipe ganhou. */
  const hasOneScore = !!tempos || part === unit;
  const hasTie = tie === 'penalties' && tournament.games.some(({ phase }) => phase);
  const columns = moves ? [t('Quem ganhou'), t('Como ganhou')]
    : hasOneScore ? [tempos ? t('Placar') : toSentence(part.many), ...(hasTie ? [tieLabel!] : [])]
    // Na bocha a partida é sempre uma só
    : options.melhor_de ? Array.from({ length: melhor_de }, (_, index) => getPartLabel(rules, index)) : [t('Placar')];
  const sideHeaders = moves ? getSuitNames(rules).map(suit => t`De ${suit}`) : isCourt && isTeam ? [t('Equipe'), t('Equipe')] : [t`Quem ${getGameVerb(rules).does}`, t('Contra')];
  const headers = [toSentence(noun.one), ...(isCourt ? [toSentence(place.one)] : []), ...(hasStage ? [''] : []), sideHeaders[0], ...columns, sideHeaders[1]];
  // Uma mesa a menos no meio da prova: o que já foi jogado nela continua no papel
  const pages = isCourt ? [{ heading: t`${countNoun(tournament.games.length, noun)} em ${countNoun(plan!.size / 2, place)}`, own: tournament.games }]
    : Array.from({ length: Math.max(...tournament.games.map(({ court }) => court)) }, (_, index) => ({ heading: `${toSentence(place.one)} ${index + 1}`, own: tournament.games.filter(({ court }) => court === index + 1) }));

  const describeSide = ({ sides, result }: TournamentGame, index: number) => {
    const { id, slot } = sides[index];
    if (!id) return <span className="text-xs">{getLabel(slot)}:</span>;
    const entrant = byId.get(id);
    return (
      <span className={cn(result?.winner === index && 'font-bold')}>
        {t`${entrant?.number && bit`Nº ${entrant.number} `}${isCourt || !entrant?.members ? getName(id) : getLabel(id)}`}
        {!entrant?.members && <span className="block text-xs">{entrant?.branchName}</span>}
      </span>
    );
  };
  const listScores = (result?: PlayedGame): string[] => {
    const reason = result?.reason && REASONS[result.reason];
    if (moves) return [result && result.winner !== null ? getLabel(result.ids[result.winner]) : '', reason ?? result?.move ?? ''];
    const score = result ? toText(result.score) : 'x';
    if (hasOneScore) return [[score, reason].filter(Boolean).join(', '), ...(hasTie ? [result?.penalties ? toText(result.penalties) : ''] : [])];
    // O juiz pode não ter tido os pontos de cada set
    const sets = reason ? [reason] : result?.sets?.map(toText) ?? [tAs('placar em sets')`${score} em ${part.many}`];
    return columns.map((_, index) => result ? sets[index] ?? '' : 'x');
  };

  return (
    <Paper isLandscape={columns.length > 3}>
      {pages.filter(({ own }) => own.length > 0).map(({ heading, own }) => (
        <PaperSheet key={heading}>
          <table className="w-full border-collapse text-left text-[15px] leading-tight">
            {/* O nome da prova vai na tabela para sair de novo em cada página */}
            <thead>
              <tr><td colSpan={headers.length} className="pb-3"><PaperTitle title={title} heading={heading} printedAt={printedAt} /></td></tr>
              <tr>{headers.map((header, index) => <th key={index} className={cn(cellClass, 'py-1', columns.includes(header) && 'text-center')}>{header}</th>)}</tr>
            </thead>
            <tbody>
              {[...own, ...Array.from({ length: EXTRA_ROWS }, () => null)].map((game, row) => {
                const cells = [game?.number, ...(isCourt ? [game?.court] : []), ...(hasStage ? [game && (game.phase ?? t`Grupo\u00a0${getGroupLetter(game.group)}`)] : [])];
                return (
                  <tr key={row} style={{ breakInside: 'avoid' }}>
                    {cells.map((cell, index) => <td key={index} className={cn(cellClass, 'h-12', index === 0 && 'text-lg font-bold')}>{cell}</td>)}
                    <td className={cn(cellClass, 'min-w-28')}>{game && describeSide(game, 0)}</td>
                    {listScores(game?.result).map((score, index) => <td key={index} className={cn(cellClass, 'min-w-16 text-center')}>{score}</td>)}
                    <td className={cn(cellClass, 'min-w-28')}>{game && describeSide(game, 1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </PaperSheet>
      ))}
    </Paper>
  );
}
