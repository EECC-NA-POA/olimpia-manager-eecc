import type { SportVenue } from '@/lib/sports';
import { t } from '@/i18n/t';

const EDGE = '#1A1206';

const Ball = ({ fill, seams, color }: { fill: string; seams: string; color: string }) => (
  <>
    <circle cx="16" cy="16" r="12" fill={fill} stroke={EDGE} strokeWidth="1.6" />
    <path d={seams} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
  </>
);

const VOLLEY = 'M16 16Q8 14 5.500 9M16 16Q18 8 24 6.500M16 16Q20 23 15 28M12 5Q10 11 16 16M27 12.500Q21 11 16 16M7 24Q13 22 16 16';
const TENNIS = 'M7.500 7.500Q14 16 7.500 24.500M24.500 7.500Q18 16 24.500 24.500';

/** Penas e base, de lado: a petequinha do badminton e a peteca */
const Shuttle = ({ feathers, base }: { feathers: string[]; base: string }) => (
  <g transform="rotate(35 16 16)">
    {feathers.map((fill, index) => <path key={index} d="M16 20L12.500 5Q16 1.500 19.500 5Z" fill={fill} stroke={EDGE} strokeWidth="1.2" strokeLinejoin="round" transform={`rotate(${(index - 1) * 21} 16 22)`} />)}
    <path d="M10.500 20H21.500Q22 28.500 16 28.500T10.500 20Z" fill={base} stroke={EDGE} strokeWidth="1.4" strokeLinejoin="round" />
  </g>
);

const YELLOW = <Ball fill="#D7E84A" seams={TENNIS} color="#fff" />;
const BALLS: Partial<Record<SportVenue, JSX.Element>> = {
  volley: <Ball fill="#F7C531" seams={VOLLEY} color="#1F4FA0" />,
  beach: <Ball fill="#FFFDF6" seams={VOLLEY} color="#C62F2B" />,
  table: <Ball fill="#fff" seams="M9 12Q12 7.500 17 7.500" color="#C9D3D8" />,
  tennis: YELLOW,
  paddle: YELLOW,
  badminton: <Shuttle feathers={['#fff', '#fff', '#fff']} base="#0B7A37" />,
  peteca: <Shuttle feathers={['#F7B500', '#CF3430', '#2F7FD0']} base="#8A5A2E" />,
};

/** Fica do lado de quem saca */
export const ServeBall = ({ venue }: { venue: SportVenue }) => <svg viewBox="0 0 32 32" className="serve-ball" role="img" aria-label={t('Saca')}>{BALLS[venue]}</svg>;
