import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChessPiece, type Shape } from '@/components/venue/ChessPiece';
import { type Criterion, describePoints, rankPlayers } from '@/lib/boardGames';
import { abbreviateName } from '@/lib/names';
import { QueueNotice } from '../QueueNotice';
import { type Desk, Extra, Footer, Main, Side, Top } from './parts';

const REASONS: Record<Criterion, string> = {
  direct: 'Perdeu no confronto direto',
  cut: 'Enfrentou gente com menos pontos',
  strength: 'Enfrentou gente com menos pontos',
  beaten: 'Ganhou de gente com menos pontos',
  wins: 'Teve menos vitórias',
};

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
  const ranked = rankPlayers(tournament, isRoundRobin);
  const podium = ranked.filter(({ place }) => place <= 3);
  return (
    <>
      <Top title={hasClosed ? 'Acabou' : 'Falta encerrar'} side={<Side>Só juízes e<br />organização veem</Side>} />
      <QueueNotice />
      {/* Com muita gente empatada na frente não cabe todo mundo, e deixar alguém de fora seria injusto */}
      {!isOpen && podium.length > 1 && podium.length <= 4 && (
        <div className="board board-chess chess-podium" aria-hidden>
          {/* Quem ganhou fica no meio */}
          {[podium[1], podium[0], ...podium.slice(2)].map(player => (
            <div key={player.id} className={`is-${player.place}`}>
              <ChessPiece venue={venue} color="white" shape={SHAPES[player.place - 1]} />
              <span>{abbreviateName(getName(player.id))}</span>
              <strong>{player.place}º</strong>
            </div>
          ))}
        </div>
      )}
      <ol className="space-y-2">
        {(isOpen ? ranked : podium).map(({ id, points, place, decidedBy }) => (
          <li key={id} className="flex items-center gap-3 rounded-xl border-2 bg-white px-3 py-2">
            <strong className="w-9 shrink-0 font-display text-[28px] leading-8">{place}º</strong>
            <span className="min-w-0 flex-1">
              <span className="block break-words font-semibold leading-5">{getName(id)}</span>
              {decidedBy && <span className="block text-sm">{REASONS[decidedBy]}</span>}
            </span>
            <span className="shrink-0 font-semibold">{describePoints(points)}</span>
          </li>
        ))}
      </ol>
      {ranked.length > podium.length && (
        <Button type="button" variant="ghost" className="h-12 text-base underline" onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Ver só os primeiros' : `Ver as ${ranked.length} pessoas`}
        </Button>
      )}
      {canEdit && (
        <Footer>
          <Extra onClick={onCorrect}>Corrigir</Extra>
          {!hasClosed ? <Main onClick={onFinish}>Encerrar</Main> : canContinue && <Extra onClick={onContinue}>Jogar mais uma rodada</Extra>}
        </Footer>
      )}
    </>
  );
}
