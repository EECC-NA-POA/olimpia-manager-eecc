import { CourtGround, CourtPlayers, getTableClass } from '@/components/venue/CourtBoard';
import { getGameLabel, getOtherLabel, getPlaceLabel } from '@/lib/gameText';
import { getNextOnCourt, isPending, isReady, type TournamentGame } from '@/lib/games';
import { getGameNoun } from '@/lib/planText';
import { cn } from '@/lib/utils';
import { SCROLL_AREA } from '../LauncherShell';
import { ALL_COURTS, type GameRef } from './gameDraft';
import { describeWait } from './NextGame';
import { Notice } from './Notice';
import { Footer, Main, Screen, Second } from './parts';
import type { GameLaunch, Ids, OpenIds } from './useGameLaunch';
import type { Desk } from './useGames';
import { bit, t } from '@/i18n/t';

interface CourtPickerProps {
  desk: Desk;
  launch: GameLaunch;
  last: GameRef | null;
  /** A quadra do juiz, a da folha que ele vai passar ou, para quem marca todas sozinho, a que acabou agora */
  kind: 'own' | 'sheet' | 'all';
  onPick: (court: number) => void;
  onBack?: () => void;
}

/** Com mais de uma quadra ou mesa, qual é */
export function CourtPicker({ desk, launch, last, kind, onPick, onBack }: CourtPickerProps) {
  const { rules, modality, tournament: { games }, courts } = desk;
  const { one, many, isMasculine } = rules.sport.place;
  const open = desk.listOpen().map(({ game }) => game.number);
  const count = games.filter(isPending).length;
  const noun = getGameNoun(rules);

  /** Com o jogo já jogado, direto no placar. Luta e jogo sem os dois passam pela tela do próximo. */
  const pick = (court: number, next: TournamentGame) => {
    if (kind !== 'all') onPick(court);
    if (kind === 'own') return;
    const ids = next.sides.map(({ id }) => id) as OpenIds;
    if (isReady(next) && !rules.sport.moves && !desk.getDraft(next) && desk.canSave(ids)) {
      desk.begin(next, ids as Ids, []);
      launch.open({ mode: 'papel', game: { number: next.number, ids: ids as Ids } });
    } else if (kind === 'all') launch.open({ view: { name: 'game', number: next.number } });
  };

  return (
    <Screen
      id={`quadras:${kind}`}
      title={modality.nome}
      question={kind === 'all' ? t`Qual ${one} acabou?` : kind === 'sheet' ? t`De qual ${one} é a folha?` : t`Qual é ${isMasculine ? bit`o seu` : bit`a sua`} ${one}?`}
      onBack={onBack}
    >
      <Notice desk={desk} launch={launch} last={last} hint={count === 0 ? t('Todos os resultados já foram lançados.') : t`${count === 1 ? bit`Falta` : bit`Faltam`} ${count} ${count === 1 ? noun.one : noun.many}. Toque ${isMasculine ? bit`no` : bit`na`} ${one}.`} />
      <div className={SCROLL_AREA}>
        <div className={cn('grid gap-3', courts > 6 ? 'grid-cols-3' : courts > 2 && 'grid-cols-2')}>
          {Array.from({ length: courts }, (_, index) => index + 1).map(court => {
            const list = games.filter(game => game.court === court);
            const next = getNextOnCourt({ games, extras: [], tables: [] }, court);
            const isOn = !!next && isReady(next);
            const ids = next?.sides.map(({ id }) => id) as OpenIds | undefined;
            const pieces = isOn ? desk.getPieces(ids!) : [];
            return (
              <button key={court} type="button" className={cn('court-card', !isOn && 'is-off')} disabled={!next} onClick={() => pick(court, next!)}>
                <span className={cn('court-card-art', getTableClass(rules.venue))}>
                  <CourtGround venue={rules.venue} />
                  {pieces.map((piece, side) => <span key={side} className="absolute inset-y-0 w-1/2" style={{ left: side === 0 ? 0 : '50%' }}><CourtPlayers venue={rules.venue} isRight={side === 1} {...piece} /></span>)}
                </span>
                <strong className="font-display text-xl font-bold leading-6">{getPlaceLabel(rules, court)}</strong>
                {next && isOn ? (
                  <>
                    <span className={cn('game-small font-semibold leading-tight', courts > 6 && 'line-clamp-2')}>{desk.getNames(ids!).join(' x ')}</span>
                    <span className="text-xs">{open.includes(next.number) ? t('Em jogo agora') : t`${getGameLabel(rules, next.number)}, ${list.indexOf(next) + 1}${noun.isMasculine ? bit`º` : bit`ª`} de ${list.length}`}</span>
                  </>
                ) : <span className="text-sm leading-tight">{next ? describeWait(desk, next) : list.length > 0 ? t('Acabou') : t`Sem ${noun.one}`}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <Footer>
        {kind === 'own'
          ? <Second onClick={() => onPick(ALL_COURTS)}>{t`Marco ${isMasculine ? bit`todos os` : bit`todas as`} ${many}`}</Second>
          : <Second onClick={() => launch.open({ view: { name: 'other' } })}>{getOtherLabel(rules)}</Second>}
      </Footer>
    </Screen>
  );
}

/** Não falta nada nesta quadra */
export function NoGames({ desk, launch, court, last, onBack }: Pick<CourtPickerProps, 'desk' | 'launch' | 'last' | 'onBack'> & { court: number }) {
  const { rules, tournament } = desk;
  const { one, isMasculine } = rules.sport.place;
  const count = tournament.games.filter(isPending).length;
  const noun = getGameNoun(rules);
  return (
    <Screen id={`acabaram:${court}`} title={getPlaceLabel(rules, court)} question={t`Acabaram ${noun.isMasculine ? bit`os` : bit`as`} ${noun.many}`} onBack={onBack}>
      <Notice desk={desk} launch={launch} last={last} hint={count > 0 ? t`${count === 1 ? bit`Falta 1` : bit`Faltam ${count}`} em ${isMasculine ? bit`outro` : bit`outra`} ${one}.` : t('Está tudo lançado.')} />
      <span className="court-card-art is-large"><CourtGround venue={rules.venue} /></span>
      <Footer>
        {onBack && count > 0 ? <Main onClick={onBack}>{t`Ir para ${isMasculine ? bit`outro` : bit`outra`} ${one}`}</Main> : <Main onClick={launch.close}>{t('Fechar')}</Main>}
        <Second onClick={() => launch.open({ view: { name: 'other' } })}>{getOtherLabel(rules)}</Second>
      </Footer>
    </Screen>
  );
}
