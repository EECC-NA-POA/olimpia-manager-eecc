import type { CriteriaVenue } from '@/lib/venues';
import { MATERIALS as M } from '../materials';
import { FLOOR_POSES, QUIMONO } from '../poses';
import { Floor, type Mini } from './mini';

const DANCERS = [
  { color: '#CF3430', head: 'M21.500 16h.01', body: 'M18.500 21.500H25L25.500 28Q28 34 34.500 36Q22 42.500 8.500 37.500Q16 34 18.500 28Z', limbs: 'M20 23L11 20.500L7 11.500M24 23L32.500 19.500M18.500 38L16.500 44.500M25 38L31 43.500M18.500 15.500Q14.500 13 12.500 17' },
  { color: '#F7B500', head: 'M43 16h.01', body: 'M40.500 21.500H46L45.500 32.500H39.500Z', limbs: 'M44 23L52 19.500L56.500 10.500M42 23L32.500 19.500M42 32L38.500 38V44.500M44 32L51.500 36.500L49.500 44' },
];
/** Uma mulher e um homem dançando, do mesmo tamanho. `grow`: o contorno creme, por baixo. */
const drawDancers = (grow: number) => DANCERS.map(({ color, head, body, limbs }) => (
  <g key={color} fill={grow ? '#FFFDF6' : color} stroke={grow ? '#FFFDF6' : color} strokeLinecap="round" strokeLinejoin="round">
    <path d={limbs} fill="none" strokeWidth={3.6 + grow} /><path d={body} strokeWidth={1.6 + grow} /><path d={head} strokeWidth={8.5 + grow} />
  </g>
));

interface Performer {
  front: string;
  back: string;
  isWoman?: boolean;
  at: string;
}
/** As mesmas poses da cena: uma mulher e um homem, do mesmo tamanho, cada um com o seu contorno creme */
const drawPair = (pose: keyof typeof FLOOR_POSES, pair: Performer[]) => {
  const [back, front, trunk, x, y, hair] = FLOOR_POSES[pose];
  return pair.map(person => [5, 0].map(grow => (
    <g key={`${grow}${person.at}`} transform={person.at} fill="none" stroke={grow ? '#FFFDF6' : person.front} strokeLinecap="round" strokeLinejoin="round">
      <g stroke={grow ? '#FFFDF6' : person.back}>{person.isWoman && <path d={hair} strokeWidth={4.5 + grow} />}<path d={back} strokeWidth={6 + grow} /></g>
      <path d={front} strokeWidth={6.5 + grow} /><path d={`${trunk}M${x} ${y}h.01`} strokeWidth={10.5 + grow} />
      {pose === 'punch' && !grow && QUIMONO}
    </g>
  )));
};

/** Onde o júri dá nota */
export const criteriaMinis: Record<CriteriaVenue, Mini> = {
  stage: () => <><Floor color={M.deep} /><path d="M32 -4L52 41H12Z" fill="#fff" opacity=".2" /><rect y="37" width="64" height="11" fill={M.woodDark} /><ellipse cx="32" cy="41" rx="18" ry="3.500" fill="#FFF1CF" /><path d="M0 0H17Q15 22 7 37H0ZM64 0H47Q49 22 57 37H64Z" fill="#9B1C2E" /><path d="M5.500 0Q5 20 2.500 37M11.500 0Q10 20 5 37M58.500 0Q59 20 61.500 37M52.500 0Q54 20 59 37" fill="none" stroke="#6E1220" strokeWidth="1.500" /></>,
  mic: () => <><Floor color={M.deep} /><path d="M32 0L52 48H12Z" fill="#fff" opacity=".16" /><rect x="27.500" y="10" width="9" height="15" rx="4.500" fill="#fff" /><path d="M23 21A9 9 0 0 0 41 21M32 30V42M25 42H39" fill="none" stroke="#fff" strokeWidth="2.400" /></>,
  mat: () => <><Floor color={M.mat} /><ellipse cx="32" cy="42" rx="29" ry="5" fill="#fff" opacity=".35" /><path d="M30 8.500V3L36 2V7.500" fill="none" stroke="#FFFDF6" strokeWidth="1.700" /><path d="M28.800 8.500h.01M34.800 7.500h.01" stroke="#FFFDF6" strokeWidth="4" strokeLinecap="round" /><g transform="translate(0 1)">{drawDancers(3)}{drawDancers(0)}</g></>,
  gym: () => (
    <>
      <Floor color="#0F7485" /><rect x="6" y="6" width="52" height="36" fill="#EAD9B4" stroke="#fff" strokeWidth="1.800" />
      {drawPair('cartwheel', [{ front: '#CF3430', back: '#8C1C1A', isWoman: true, at: 'translate(1.100 11.200) scale(.67)' }, { front: '#2446A0', back: '#142A66', at: 'translate(62.900 11.200) scale(-.67 .67)' }])}
    </>
  ),
  kata: () => (
    <>
      <Floor color="#16324F" /><rect x="9" y="7" width="46" height="34" fill="#C0392B" />
      <path d="M9 0V48M20.500 0V48M32 0V48M43.500 0V48M55 0V48M0 7H64M0 18.300H64M0 29.700H64M0 41H64" stroke="#fff" opacity=".2" />
      {drawPair('punch', [{ front: '#0B7A37', back: '#05481F', isWoman: true, at: 'translate(.6 9.200) scale(.7)' }, { front: '#F7B500', back: '#A97700', at: 'translate(29.300 9.200) scale(.7)' }])}
    </>
  ),
  wall: () => <><Floor color="#EFE7DA" /><path d="M25 4H39" stroke="#4A3B2A" strokeWidth="3" /><rect x="12" y="10" width="40" height="31" fill="#CFE6F5" stroke="#4A3B2A" strokeWidth="4.500" /><circle cx="42" cy="18" r="3" fill="#F4C430" /><path d="M14.500 38.500L25 25L32 32L38 27L49.500 38.500Z" fill="#1E7A38" /></>,
  poem: () => <><Floor color={M.deep} /><rect x="14" y="4" width="36" height="44" fill="#fff" /><path d="M20 12H42M20 18H37M20 24H44M20 30H33" stroke={M.deep} strokeWidth="2.200" /></>,
};
