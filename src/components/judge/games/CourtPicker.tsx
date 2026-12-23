import { CourtGround, CourtPlayers } from '@/components/venue/CourtBoard';
import { getGameLabel, getGameNoun, getPlaceLabel } from '@/lib/gameText';
import { getNextOnCourt, isPending, isReady, type TournamentGame } from '@/lib/games';
import { cn } from '@/lib/utils';
import { SCROLL_AREA } from '../LauncherShell';
import { describeWait } from './NextGame';
import { Notice } from './Notice';
import { Footer, Main, Screen, Second } from './parts';
import type { GameLaunch, Ids, OpenIds } from './useGameLaunch';
import type { Desk } from './useGames';

interface CourtPickerProps {
  desk: Desk;
  launch: GameLaunch;
  last: number | null;
  onPick: (court: number) => void;
}

/** Com mais de uma quadra ou mesa: a do juiz ou, para quem marca todas sozinho, a que acabou agora */
export function CourtPicker({ desk, launch, last, onPick }: CourtPickerProps) {
  const { rules, modality, tournament: { games }, courts } = desk;
  const { one, many, isMasculine } = rules.sport.place;
  const isPaper = launch.mode === 'papel';
  const open = desk.listOpen().map(({ game }) => game.number);
  const count = games.filter(isPending).length;
  const noun = getGameNoun(rules);

  /** Do papel, direto no placar. Luta e jogo sem os dois passam pela tela do próximo. */
  const pick = (court: number, next: TournamentGame) => {
    if (!isPaper) return onPick(court);
    const ids = next.sides.map(({ id }) => id) as OpenIds;
    if (!isReady(next) || rules.sport.moves || desk.getDraft(next) || !desk.canSave(ids)) return launch.open({ view: { name: 'game', number: next.number } });
    desk.begin(next, ids as Ids, []);
    launch.open({ game: next.number });
  };

  return (
    <Screen
      id={`quadras:${isPaper}`}
      title={modality.nome}
      question={isPaper ? `Qual ${one} acabou?` : `Qual é ${isMasculine ? 'o seu' : 'a sua'} ${one}?`}
      onClose={launch.close}
    >
      <Notice desk={desk} launch={launch} last={last} hint={count === 0 ? 'Todos os resultados já foram lançados.' : `${count === 1 ? 'Falta' : 'Faltam'} ${count} ${count === 1 ? noun.one : noun.many}. Toque ${isMasculine ? 'no' : 'na'} ${one}.`} />
      <div className={SCROLL_AREA}>
        <div className={cn('grid gap-2', courts > 6 ? 'grid-cols-3' : courts > 2 && 'grid-cols-2')}>
          {Array.from({ length: courts }, (_, index) => index + 1).map(court => {
            const list = games.filter(game => game.court === court);
            const next = getNextOnCourt({ games, extras: [], tables: [] }, court);
            const isOn = !!next && isReady(next);
            const ids = next?.sides.map(({ id }) => id) as OpenIds | undefined;
            const pieces = isOn ? desk.getPieces(ids!) : [];
            return (
              <button key={court} type="button" className={cn('court-card', courts === 2 && 'is-wide', !isOn && 'is-off')} disabled={!next} onClick={() => pick(court, next!)}>
                <span className="court-card-art">
                  <CourtGround venue={rules.venue} />
                  {pieces.map((piece, side) => <span key={side} className="absolute inset-y-0 w-1/2" style={{ left: side === 0 ? 0 : '50%' }}><CourtPlayers venue={rules.venue} isRight={side === 1} {...piece} /></span>)}
                </span>
                <strong className="font-display text-xl font-bold leading-6">{getPlaceLabel(rules, court)}</strong>
                {next && isOn ? (
                  <>
                    <span className="line-clamp-2 text-sm font-semibold leading-[17px]">{desk.getName(ids![0])} x {desk.getName(ids![1])}</span>
                    <span className="text-xs">{open.includes(next.number) ? 'Em jogo agora' : `${getGameLabel(rules, next.number)}, ${list.indexOf(next) + 1}º de ${list.length}`}</span>
                  </>
                ) : <span className="text-sm leading-[17px]">{next ? describeWait(desk, next) : list.length > 0 ? 'Acabou' : `Sem ${noun.one}`}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <Footer>
        {isPaper
          ? <Second onClick={() => launch.open({ view: { name: 'other' } })}>{noun.isMasculine ? 'Outro' : 'Outra'} {noun.one}</Second>
          : <Second onClick={() => launch.change({ mode: 'papel' })}>Marco {isMasculine ? 'todos os' : 'todas as'} {many}</Second>}
      </Footer>
    </Screen>
  );
}

/** Não falta nada nesta quadra */
export function NoGames({ desk, launch, court, last, onBack }: Pick<CourtPickerProps, 'desk' | 'launch' | 'last'> & { court: number; onBack?: () => void }) {
  const { rules, tournament } = desk;
  const { one, isMasculine } = rules.sport.place;
  const count = tournament.games.filter(isPending).length;
  const noun = getGameNoun(rules);
  return (
    <Screen id={`acabaram:${court}`} title={getPlaceLabel(rules, court)} question={`Acabaram ${noun.isMasculine ? 'os' : 'as'} ${noun.many}`} onBack={onBack} onClose={launch.close}>
      <Notice desk={desk} launch={launch} last={last} hint={count > 0 ? `${count === 1 ? 'Falta 1' : `Faltam ${count}`} em ${isMasculine ? 'outro' : 'outra'} ${one}.` : 'Está tudo lançado.'} />
      <span className="court-card-art is-large"><CourtGround venue={rules.venue} /></span>
      <Footer>
        {onBack && count > 0 ? <Main onClick={onBack}>Ir para {isMasculine ? 'outro' : 'outra'} {one}</Main> : <Main onClick={launch.close}>Fechar</Main>}
        <Second onClick={() => launch.open({ view: { name: 'other' } })}>{noun.isMasculine ? 'Outro' : 'Outra'} {noun.one}</Second>
      </Footer>
    </Screen>
  );
}
