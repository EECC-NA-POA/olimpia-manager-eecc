import { useState } from 'react';
import { ChevronRight, ClipboardPen, PlayCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ModalityMini } from '@/components/venue/ModalityMini';
import { paint } from '@/components/venue/Piece';
import { isGameKey } from '@/lib/gameKeys';
import { describeOpenSlot, describeSets, endSentence, formatTouchTime, getGameLabel, getGameVerb, getPlaceLabel, toFinalScore } from '@/lib/gameText';
import { isPending, isReady, type TournamentGame } from '@/lib/games';
import { getGameNoun } from '@/lib/planText';
import { type GameRules, readGameRules, type Side } from '@/lib/sports';
import { DefaultScores } from '../DefaultScores';
import { LauncherWindow } from '../LauncherShell';
import type { LauncherProps } from '../launchers';
import { GameLauncher } from './GameLauncher';
import { describeWait } from './NextGame';
import { type OpenIds, useGameLaunch } from './useGameLaunch';
import { type Desk, useGames } from './useGames';
import { bit, t, tAs } from '@/i18n/t';

/** O caminho são os dois botões de cima: a lista mostra o começo, e o resto quando pedem */
const FIRST_SHOWN = 5;
const PAGE_SIZE = 30;

/** Jogos, lutas e puxadas para o juiz. Regra antiga, que só guarda quem ganhou, fica na tela que serve para todas. */
export function GameScores(props: LauncherProps) {
  const rules = readGameRules(props.context.modelFields);
  return rules ? <GamesPage {...props} rules={rules} /> : <DefaultScores {...props} />;
}

/** Em que ponto está, em um título e uma frase */
function describeState({ rules, tournament: { games, extras }, courts }: Desk): [string, string] {
  const { one, many, isMasculine } = getGameNoun(rules);
  const pending = games.filter(isPending).length;
  const unchecked = [...games, ...extras].filter(({ result }) => result && !result.isConfirmed).length;
  const check = unchecked > 0 ? t`${unchecked === 1 ? bit`Falta` : bit`Faltam`} conferir ${unchecked}.` : '';
  if (courts === 0) return [extras.length > 0 ? `${extras.length} ${extras.length === 1 ? one : many}` : t('Sem montagem'), check || t`Ninguém montou ${isMasculine ? bit`os` : bit`as`} ${many}: você escolhe quem ${getGameVerb(rules).does}.`];
  if (pending === 0) return [t('Está tudo lançado'), check || `${games.length} ${games.length === 1 ? one : many}.`];
  const hasStarted = pending < games.length;
  return [
    hasStarted ? t`${pending === 1 ? bit`Falta` : bit`Faltam`} ${pending} de ${games.length}` : `${games.length} ${games.length === 1 ? one : many}`,
    check || (hasStarted ? t('O que já foi lançado está conferido.') : t('Nenhum resultado ainda.')),
  ];
}

function GamesPage({ rules, ...props }: LauncherProps & { rules: GameRules }) {
  const { modality, context: { modelFields, scores }, canEdit } = props;
  const launch = useGameLaunch();
  const desk = useGames(props, rules);
  const { games, extras } = desk.tournament;
  const [title, text] = describeState(desk);
  const { one, isMasculine } = getGameNoun(rules);
  const played = [...games, ...extras].filter(({ result }) => result);
  const isDone = games.length > 0 && !games.some(isPending);
  const open = (game: TournamentGame) => launch.start('papel', { view: { name: 'game', number: game.number, ids: game.sides.map(({ id }) => id) as OpenIds } });
  const list = { desk, onOpen: canEdit ? open : undefined };

  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-xl space-y-4 rounded-2xl bg-card p-4 shadow-[0_0_0_1.5px_#CFD6D2,0_5px_0_1px_#C3CCC7]">
        <div className="flex items-center gap-3">
          <ModalityMini modality={modality} fields={modelFields} />
          <div className="min-w-0">
            <p className="font-display text-[28px] font-bold leading-8 text-olimpics-green-deep">{title}</p>
            <p>{text}</p>
          </div>
        </div>
        {canEdit && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button size="lg" variant={isDone ? 'outline' : 'default'} className="h-14 px-3 text-base" onClick={() => launch.start('ao-vivo')}>
              <PlayCircle className="mr-2 h-5 w-5" />
              {t`Lançar na hora ${isMasculine ? bit`do` : bit`da`} ${one}`}
            </Button>
            <Button size="lg" variant="outline" className="h-14 px-3 text-base" onClick={() => launch.start('papel')}>
              <ClipboardPen className="mr-2 h-5 w-5" />
              {t('Passar do papel')}
            </Button>
          </div>
        )}
      </div>
      <GameList {...list} title={t('Falta conferir')} games={played.filter(({ result }) => !result!.isConfirmed)} />
      <GameList {...list} title={tAs('verbo')`Falta ${getGameVerb(rules).toDo}`} games={games.filter(isPending)} />
      <GameList {...list} title={isMasculine ? t('Conferidos') : t('Conferidas')} games={played.filter(({ result }) => result!.isConfirmed)} />
      {/* Nota lançada antes de a regra ter o formato do jogo */}
      {scores.some(({ values }) => Object.keys(values).some(key => !isGameKey(key))) && <DefaultScores {...props} />}
      {canEdit && launch.mode && <LauncherWindow isTall onClose={launch.close}><GameLauncher desk={desk} launch={launch} /></LauncherWindow>}
    </div>
  );
}

interface GameListProps {
  desk: Desk;
  title: string;
  games: TournamentGame[];
  /** Sem ele, só mostra: o evento já fechou */
  onOpen?: (game: TournamentGame) => void;
}

function GameList({ desk, title, games, onOpen }: GameListProps) {
  const [limit, setLimit] = useState(FIRST_SHOWN);
  if (games.length === 0) return null;
  return (
    <section className="mx-auto max-w-xl space-y-2">
      <h3 className="font-semibold">{title} ({games.length})</h3>
      <ul className="space-y-2">
        {games.slice(0, limit).map(game => <li key={`${game.number}:${game.sides[0].id}:${game.sides[1].id}`}><GameRow desk={desk} game={game} onOpen={onOpen} /></li>)}
      </ul>
      {games.length > limit && <Button variant="outline" className="h-12 w-full text-base" onClick={() => setLimit(limit + PAGE_SIZE)}>{t('Mostrar mais')}</Button>}
    </section>
  );
}

function GameRow({ desk, game, onOpen }: { desk: Desk; game: TournamentGame; onOpen?: (game: TournamentGame) => void }) {
  const { rules } = desk;
  const { number, court, sides, conflicts, phase } = game;
  const result = game.result && toFinalScore(rules, game.result);
  const ids = sides.map(({ id }) => id) as OpenIds;
  const pieces = desk.getPieces(ids);
  const names = desk.getNames(ids);
  const Row = onOpen ? 'button' : 'div';
  const [other] = conflicts;
  return (
    <Row
      {...(onOpen && { type: 'button' as const, onClick: () => onOpen(game) })}
      className={`flex min-h-16 w-full items-center gap-2 rounded-lg border-2 bg-white py-2 pl-3 pr-2 text-left ${result && !result.isConfirmed ? 'border-amber-400' : 'border-input/60'} ${onOpen ? 'hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2' : ''}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-gray-700">{[getGameLabel(rules, number), court > 0 && getPlaceLabel(rules, court).toLowerCase(), phase?.toLowerCase()].filter(Boolean).join(', ')}</span>
        {([0, 1] as Side[]).map(side => (
          <span key={side} className="flex items-center gap-2 leading-6">
            <span aria-hidden className="h-4 w-2 shrink-0 rounded-sm bg-[var(--front)] shadow-[inset_0_0_0_1px_var(--back)]" style={pieces[side] ? paint(pieces[side]!.color) : undefined} />
            <span className={`min-w-0 flex-1 truncate ${result?.winner === side ? 'font-bold' : ''} ${ids[side] ? '' : 'text-gray-600'}`}>{ids[side] ? names[side] : describeOpenSlot(rules, sides[side].slot) || t('Ninguém ainda')}</span>
            {result && <span className="shrink-0 font-display text-xl font-bold leading-6">{!rules.sport.moves && result.reason !== 'missed' ? result.score[side] : result.winner === side && (result.reason === 'missed' ? t('W.O.') : '✓')}</span>}
          </span>
        ))}
        {result?.sets && <span className="block text-sm">{describeSets(result.sets)}</span>}
        {result?.winner === null && result.reason && <span className="block text-sm">{t('Ninguém veio')}</span>}
        {!result && !isReady(game) && <span className="block text-sm text-gray-700">{describeWait(desk, game)}</span>}
        {result && other && (
          <span className="mt-1 block rounded bg-amber-100 px-2 py-1 text-sm text-amber-950">
            {t`Vale esse, das ${formatTouchTime(result.time)}. Outro juiz marcou: ${endSentence(desk.describeResult(other))}`}
          </span>
        )}
      </span>
      {onOpen && <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden />}
    </Row>
  );
}
