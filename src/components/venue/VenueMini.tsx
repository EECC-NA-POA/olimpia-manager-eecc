import { useId } from 'react';
import type { Venue } from '@/lib/venues';
import { cn } from '@/lib/utils';
import { Grass } from './Grass';
import { MATERIALS as M } from './materials';
import { attemptsMinis } from './minis/attempts';
import { chessMinis } from './minis/chess';
import { criteriaMinis } from './minis/criteria';
import { gamesMinis } from './minis/games';
import { heightMinis } from './minis/height';
import { Floor, type Mini } from './minis/mini';
import { crowdMini, raceMinis, relayMini, relayPoolMini, wavesMini } from './minis/race';
import { roundsMinis } from './minis/rounds';

/** `crowd` e `waves`: largada sem raias, todos juntos ou em turmas */
type MiniName = Venue | 'crowd' | 'waves' | 'relay' | 'relayPool';
const ART: Record<MiniName, Mini> = { ...raceMinis, crowd: crowdMini, waves: wavesMini, relay: relayMini, relayPool: relayPoolMini, ...attemptsMinis, ...heightMinis, ...roundsMinis, ...criteriaMinis, ...gamesMinis, ...chessMinis };

/** Sem saber o lugar, uma medalha: o lugar errado confundiria */
const medal = (
  <>
    <Floor color={M.deep} />
    <path d="M22 0L30 22M42 0L34 22" stroke={M.line} strokeWidth="7" />
    <circle cx="32" cy="30" r="12" fill="#F4C430" stroke={M.ink} strokeWidth="1.500" /><circle cx="32" cy="30" r="7.500" fill="none" stroke={M.ink} strokeWidth="1.500" />
  </>
);

interface VenueMiniProps {
  venue: MiniName | null;
  /** Uma faixa, em vez do quadro inteiro */
  isWide?: boolean;
  className?: string;
}

/** O lugar da prova em miniatura, para reconhecer de longe. Só enfeite: o nome da modalidade fica sempre ao lado. */
export function VenueMini({ venue, isWide, className }: VenueMiniProps) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 64 48" preserveAspectRatio={isWide ? 'xMidYMid slice' : undefined} className={cn('h-12 w-16 shrink-0 rounded-md', className)} aria-hidden>
      {(venue && ART[venue]?.(<Grass id={id} width={64} height={48} stripe={10} />)) ?? medal}
    </svg>
  );
}
