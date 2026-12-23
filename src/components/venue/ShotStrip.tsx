import type { Series } from '@/lib/targets';
import type { RoundVenue } from '@/lib/venues';
import '@/styles/boards/range.css';
import { getShotPaint } from './shotPaint';

/** Uma série em quadrinhos, cada um da cor do anel em que a flecha entrou */
export const ShotStrip = ({ venue, series }: { venue: RoundVenue | null; series: Series }) => (
  <span className="range-strip">
    {series.shots?.map((shot, index) => <span key={index} style={getShotPaint(venue, shot)}>{shot}</span>)}
    {series.isSkipped && 'Não atirou'}
  </span>
);
