import type { ReactNode } from 'react';
import type { RaceVenue } from '@/lib/venues';
import { Figure, paint } from './Piece';
import '@/styles/boards/start.css';
import '@/styles/boards/finish.css';
import { t } from '@/i18n/t';

interface FinishTrussProps {
  /** Voltar ou fechar */
  start: ReactNode;
  clock: ReactNode;
  /** "12 de 42 chegaram" */
  count: string;
  end?: ReactNode;
}

/** O pórtico da chegada, com o relógio pendurado nele */
export const FinishTruss = ({ start, clock, count, end }: FinishTrussProps) => (
  <div className="finish-truss">
    {start}
    <div className="min-w-0 text-center">
      {clock}
      <p className="finish-count" role="status">{count}</p>
    </div>
    {end}
  </div>
);

export interface FinishBib {
  id: number;
  /** "037", ou "?" para quem ainda espera um número */
  number: string;
  time: string;
  /** `target`: é deste tempo o próximo número */
  tone: 'done' | 'target' | 'waiting';
  label: string;
  onPick: () => void;
}

interface FinishFunnelProps {
  venue: RaceVenue | null;
  bibs: FinishBib[];
  /** Os que não couberam */
  rest?: { count: number; onPick: () => void };
  children?: ReactNode;
}

/** O funil depois da linha: quem chegou espera ali até o juiz dizer o número */
export const FinishFunnel = ({ venue, bibs, rest, children }: FinishFunnelProps) => (
  <div className={`finish-funnel start-scene is-${venue}`}>
    <ol className="finish-bibs" aria-label={t('Últimas chegadas')}>
      {bibs.map(({ id, number, time, tone, label, onPick }) => (
        <li key={id}>
          <button type="button" className={`finish-bib is-${tone}`} aria-label={label} onClick={onPick}><b>{number}</b>{time}</button>
        </li>
      ))}
      {rest && <li><button type="button" className="finish-rest" aria-label={t`Mais ${rest.count} tempos sem número`} onClick={rest.onPick}>+{rest.count}</button></li>}
    </ol>
    {children}
  </div>
);

/** O tempo do atleta no pórtico, e ele passando a linha */
export const FinishArt = ({ venue, isWoman, children }: { venue: RaceVenue | null; isWoman?: boolean; children: ReactNode }) => (
  <div className="board board-track">
    <div className={`start-scene is-${venue}`}>
      <p className="start-truss" aria-hidden>{t('Chegada')}</p>
      <div className="start-ground finish-art">
        {children}
        <span style={paint(3)} aria-hidden><Figure pose="win" isWoman={isWoman} /></span>
      </div>
    </div>
  </div>
);
