import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChessPiece, type Shape } from '@/components/venue/ChessPiece';
import { describePoints, rankPlayers } from '@/lib/boardGames';
import { CRITERION_TEXT } from '@/lib/chessText';
import { abbreviateName } from '@/lib/names';
import { useSendStatus } from '../LastSaved';
import { QueueNotice } from '../QueueNotice';
import { Column, type Desk, Extra, Footer, Main, Side, Top } from './parts';
import { t } from '@/i18n/t';

/** Do 1º ao 3º lugar */
const SHAPES: Shape[] = ['king', 'queen', 'rook'];

interface StandingsProps {
  desk: Desk;
  isRoundRobin: boolean;
  /** Falso com o evento fechado: só para ver */
  canEdit: boolean;
  hasClosed: boolean;
  /** Parou antes da última rodada */
  canContinue: boolean;
  onFinish: () => void;
  onCorrect: () => void;
  onContinue: () => void;
}

/** 6. Acabou: quem ficou na frente e por quê. O atleta não vê. */
export function Standings({ desk: { venue, tournament, getName }, isRoundRobin, canEdit, hasClosed, canContinue, onFinish, onCorrect, onContinue }: StandingsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const status = useSendStatus();
  const ranked = rankPlayers(tournament, isRoundRobin);
  const podium = ranked.filter(({ place }) => place <= 3);
  return (
    <Column>
      <Top title={hasClosed ? t('Acabou') : t('Falta encerrar')} side={<Side>{t('Só juízes e')}<br />{t('organização veem')}</Side>} />
      <p role="status" className="-mt-2 text-sm">{status}</p>
      <QueueNotice onlyProblems />
      {/* Com muita gente empatada na frente não cabe todo mundo, e deixar alguém de fora seria injusto */}
      {!isOpen && podium.length > 1 && podium.length <= 4 && (
        <div className="board board-chess chess-podium" aria-hidden>
          {/* Quem ganhou fica no meio */}
          {[podium[1], podium[0], ...podium.slice(2)].map(player => (
            <div key={player.id} className={`is-${player.place}`}>
              <ChessPiece venue={venue} color="white" shape={SHAPES[player.place - 1]} />
              <span>{abbreviateName(getName(player.id))}</span>
              <strong>{t`${player.place}º`}</strong>
            </div>
          ))}
        </div>
      )}
      <ol className="space-y-2">
        {(isOpen ? ranked : podium).map(({ id, points, place, decidedBy }) => (
          <li key={id} className="flex items-center gap-3 rounded-xl border-2 bg-white px-3 py-2">
            <strong className="w-9 shrink-0 font-display text-[28px] leading-8">{t`${place}º`}</strong>
            <span className="min-w-0 flex-1">
              <span className="block break-words font-semibold leading-5">{getName(id)}</span>
              {decidedBy && <span className="block text-sm">{CRITERION_TEXT[decidedBy]}</span>}
            </span>
            <span className="shrink-0 font-semibold">{describePoints(points)}</span>
          </li>
        ))}
      </ol>
      {ranked.length > podium.length && (
        <Button type="button" variant="ghost" className="h-12 text-base underline" onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? t('Ver só os primeiros') : t`Ver as ${ranked.length} pessoas`}
        </Button>
      )}
      {canEdit && (
        <Footer>
          <Extra onClick={onCorrect}>{t('Corrigir')}</Extra>
          {!hasClosed ? <Main onClick={onFinish}>{t('Encerrar')}</Main> : canContinue && <Extra onClick={onContinue}>{t('Jogar mais uma rodada')}</Extra>}
        </Footer>
      )}
    </Column>
  );
}
