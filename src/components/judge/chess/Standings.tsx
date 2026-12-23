import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { describePoints, rankPlayers } from '@/lib/boardGames';
import { CRITERION_TEXT } from '@/lib/chessText';
import { QueueNotice } from '../QueueNotice';
import { type Desk, Extra, Footer, Main, Side, Top } from './parts';

interface StandingsProps {
  desk: Desk;
  isRoundRobin: boolean;
  hasClosed: boolean;
  /** Parou antes da última rodada */
  canContinue: boolean;
  onFinish: () => void;
  onCorrect: () => void;
  onContinue: () => void;
}

/** 6. Acabou: quem ficou na frente e por quê. O atleta não vê. */
export function Standings({ desk: { tournament, getName }, isRoundRobin, hasClosed, canContinue, onFinish, onCorrect, onContinue }: StandingsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const ranked = rankPlayers(tournament, isRoundRobin);
  const podium = ranked.filter(({ place }) => place <= 3);
  return (
    <>
      <Top title={hasClosed ? 'Acabou' : 'Falta encerrar'} side={<Side>Só juízes e<br />organização veem</Side>} />
      <QueueNotice />
      <ol className="space-y-2">
        {(isOpen ? ranked : podium).map(({ id, points, place, decidedBy }) => (
          <li key={id} className="flex items-center gap-3 rounded-xl border-2 bg-white px-3 py-2">
            <strong className="w-9 shrink-0 font-display text-[28px] leading-8">{place}º</strong>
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
          {isOpen ? 'Ver só os primeiros' : `Ver as ${ranked.length} pessoas`}
        </Button>
      )}
      <Footer>
        <Extra onClick={onCorrect}>Corrigir</Extra>
        {!hasClosed ? <Main onClick={onFinish}>Encerrar</Main> : canContinue && <Extra onClick={onContinue}>Jogar mais uma rodada</Extra>}
      </Footer>
    </>
  );
}
