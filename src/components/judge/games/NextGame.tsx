import { useState } from 'react';
import { ArrowLeftRight, ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { CourtBoard } from '@/components/venue/CourtBoard';
import { describeOpenSlot, describeProgress, endSentence, getGameLabel, getGameVerb, getOtherLabel, getPlaceLabel } from '@/lib/gameText';
import { FIRST_EXTRA, getGroupLetter, isReady as isGameReady, type TournamentGame } from '@/lib/games';
import { getLiveGame, type Touch } from '@/lib/liveGame';
import { getGameNoun, toSentence } from '@/lib/planText';
import { joinNames } from '@/lib/text';
import type { Side } from '@/lib/sports';
import { type GameRef, getDraftMode } from './gameDraft';
import { Notice } from './Notice';
import { Footer, Main, Screen, Second, Third } from './parts';
import type { GameLaunch, Ids, Mode, OpenIds } from './useGameLaunch';
import type { Desk } from './useGames';

/** "Quadra 1, jogo 3 de 10, grupo A" ou, curto para caber ao lado da seta de voltar, "Tatame 2, luta 8, quartas" */
export function describeGame({ rules, tournament: { games, tables } }: Desk, { number, court, group, phase }: TournamentGame) {
  const label = getGameLabel(rules, number);
  if (number >= FIRST_EXTRA) return label;
  const stage = phase?.toLowerCase().replace(' de final', '');
  return [getPlaceLabel(rules, court), `${label.toLowerCase()}${stage ? '' : ` de ${games.length}`}`, stage ?? (tables.length > 1 && `grupo ${getGroupLetter(group)}`)].filter(Boolean).join(', ');
}

/** Por que a vaga ainda não abriu */
export function describeWait({ rules }: Desk, { sides }: TournamentGame) {
  const numbers = [...new Set(sides.flatMap(({ id, waitsFor = [] }) => id ? [] : waitsFor))].sort((a, b) => a - b);
  const { one, many, isMasculine } = getGameNoun(rules);
  if (numbers.length === 0) return 'O grupo empatou: quem organiza escolhe quem passa.';
  if (numbers.length > 3) return `Faltam ${numbers.length} ${many} antes ${isMasculine ? 'deste' : 'desta'}.`;
  return numbers.length === 1
    ? `Falta ${isMasculine ? 'o' : 'a'} ${one} ${numbers[0]}.`
    : `Faltam ${isMasculine ? 'os' : 'as'} ${many} ${joinNames(numbers.map(String))}.`;
}

interface NextGameProps {
  desk: Desk;
  launch: GameLaunch;
  game: TournamentGame;
  last: GameRef | null;
  onBack?: () => void;
}

/** Quem joga agora e onde. O toque em quem saca, ou em quem ganhou a luta, já segue. */
export function NextGame({ desk, launch, game, last, onBack }: NextGameProps) {
  const [left, setLeft] = useState<Side>(0);
  const { rules, tournament } = desk;
  const { sport } = rules;
  const { one, isMasculine } = getGameNoun(rules);
  const { number, sides } = game;
  const ids: OpenIds = [sides[0].id, sides[1].id];
  const names = desk.getNames(ids);
  const isPaper = launch.mode === 'papel';
  const draft = desk.getDraft(game);
  const isKnown = ids.every(Boolean);
  /** Dá para lançar: os dois lados já saíram, e há em quem guardar a nota */
  const isReady = isKnown && desk.canSave(ids);
  const asksServer = isReady && !draft && !!sport.serve && !isPaper;

  const begin = (mode: Mode, touches: Touch[]) => {
    // Outra aba pode ter começado antes
    const started = desk.getDraft(game);
    if (!started) desk.begin(game, ids as Ids, touches);
    launch.open({ mode: started ? getDraftMode(started) : mode, game: { number, ids: ids as Ids } });
  };
  const start = (server?: Side) => begin('ao-vivo', [
    ...(left === 1 ? [{ type: 'swapSides' as const }] : []),
    ...(server === undefined ? [] : [{ type: 'serve' as const, side: server }]),
  ]);

  const pieces = desk.getPieces(ids);
  const board = (left === 0 ? [0, 1] as const : [1, 0] as const).map(side => {
    if (!pieces[side]) {
      const onPick = () => launch.open({ view: { name: 'slot', number, ids, side } });
      return { name: describeOpenSlot(rules, sides[side].slot) || 'Ninguém ainda', tone: 'muted' as const, action: 'Dizer quem é', onPick };
    }
    const onPick = !isReady || draft ? undefined
      : sport.moves ? () => launch.open({ view: { name: 'move', number, ids: ids as Ids, winner: side } })
      : asksServer ? () => start(side) : undefined;
    return { ...pieces[side], onPick };
  });

  const [question, hint] = !isKnown ? [`Quem ${getGameVerb(rules)} aqui?`, `${describeWait(desk, game)} Se você já sabe, toque no lado vazio.`]
    : !isReady ? ['Falta gente', 'As duas equipes estão sem atletas. Quem organiza precisa colocar antes.']
    : draft ? [`${toSentence(one)} pela metade`, endSentence(describeProgress(rules, getLiveGame(rules, draft.touches, !!game.phase), names))]
    : sport.moves ? ['Quem ganhou?', 'Toque em quem ganhou.']
    : asksServer ? ['Quem saca primeiro?', 'Toque em quem saca, e o jogo começa.']
    : [`${isMasculine ? 'Próximo' : 'Próxima'} ${one}`, endSentence(`${names[0]} contra ${names[1]}`)];

  const others = tournament.games.filter(({ court }) => court === game.court);
  const position = others.findIndex(other => other.number === number);
  const goTo = (target: TournamentGame) => (launch.view ? launch.change : launch.open)({ view: { name: 'game', number: target.number } });
  const before = others[position - 1];
  const after = position < 0 ? undefined : others[position + 1];
  /** Para o juiz já ir chamando */
  const following = others.slice(position + 1).find(isGameReady);

  return (
    <Screen id={`proximo:${number}`} title={describeGame(desk, game)} question={question} onBack={onBack}>
      <Notice desk={desk} launch={launch} current={game} last={last} hint={hint} />
      <CourtBoard venue={rules.venue} sides={[board[0], board[1]]} label={names.join(' contra ')} className="game-board">
        {isReady && !draft && !sport.moves && !isPaper && (
          <button type="button" className="game-swap" onClick={() => setLeft(left === 0 ? 1 : 0)} aria-label="Trocar os lados"><ArrowLeftRight /></button>
        )}
      </CourtBoard>
      {position >= 0 && following && <p className="game-small line-clamp-2 shrink-0 leading-tight">Depois: {desk.getNames([following.sides[0].id, following.sides[1].id]).join(' contra ')}</p>}
      <Footer>
        {draft && <Main onClick={() => launch.open({ mode: getDraftMode(draft), game: { number, ids: draft.ids } })}><Play />Continuar</Main>}
        {isReady && !draft && !sport.moves && (isPaper ? (
          <>
            <Main onClick={() => begin('papel', [])}>Digitar o placar</Main>
            <Second onClick={() => launch.open({ mode: 'ao-vivo', view: { name: 'game', number, ids } })}>Marcar na hora {isMasculine ? 'do' : 'da'} {one}</Second>
          </>
        ) : (
          <>
            {!asksServer && <Main onClick={() => start()}><Play />Começar {isMasculine ? 'o' : 'a'} {one}</Main>}
            <Second onClick={() => begin('papel', [])}>Só digitar o placar</Second>
          </>
        ))}
        {isReady && !draft && (
          <Third onClick={() => launch.open({ view: { name: 'missing', number, ids } })}>{desk.isTeam ? 'Faltou uma equipe' : 'Alguém não veio'}</Third>
        )}
        <div className="grid grid-cols-[1fr_auto_1fr] max-[359px]:[&_button]:text-[15px]">
          {before ? <Third className="justify-start gap-0.5 px-0 no-underline" onClick={() => goTo(before)}><ChevronLeft />{getGameLabel(rules, before.number)}</Third> : <span />}
          <Third className="px-0" onClick={() => launch.open({ view: { name: 'other' } })}>{getOtherLabel(rules)}</Third>
          {after ? <Third className="justify-end gap-0.5 px-0 no-underline" onClick={() => goTo(after)}>{getGameLabel(rules, after.number)}<ChevronRight /></Third> : <span />}
        </div>
      </Footer>
    </Screen>
  );
}
