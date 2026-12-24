import type { ReactNode } from 'react';
import type { CriteriaVenue } from '@/lib/venues';
import { cn } from '@/lib/utils';
import '@/styles/board.css';
import '@/styles/boards/stage.css';
import { JudgesTable } from './JudgesTable';
import { Figure, paint, type PieceData, type Pose } from './Piece';
import { t } from '@/i18n/t';

type Performer = Pick<PieceData, 'color' | 'isWoman'>;

/** Sem pessoa de verdade, e na equipe: uma mulher e um homem, lado a lado */
export const PAIR: Performer[] = [{ color: 0, isWoman: true }, { color: 2 }];

interface SceneArt {
  floor: ReactNode;
  /** Como está quem se apresenta. Sem isto, de pé. */
  pose?: Pose;
  /** O que só há com uma pessoa só: o microfone na frente dela */
  prop?: ReactNode;
}

const CURTAIN = (
  <>
    <path d="M0 0H60Q57 46 27 84H0ZM328 0H268Q271 46 301 84H328Z" fill="#9B1C2E" />
    <path d="M11 0Q11 44 6 84M24 0Q23 46 12 84M37 0Q35 46 18 84M50 0Q47 44 23 84M317 0Q317 44 322 84M304 0Q305 46 316 84M291 0Q293 46 310 84M278 0Q281 44 305 84" fill="none" stroke="#6E1220" strokeWidth="3" />
    <path d="M17.500 0Q17 45 9 84M30.500 0Q29 46 15 84M43.500 0Q41 45 20.500 84M310.500 0Q311 45 319 84M297.500 0Q299 46 313 84M284.500 0Q287 45 307.500 84" fill="none" stroke="#C23A4E" strokeWidth="1.600" />
    <path d="M44 58Q32 64 20 62M284 58Q296 64 308 62" fill="none" stroke="#F4C430" strokeWidth="3" strokeLinecap="round" />
    <path d="M-4 -4H332V7H328Q314.300 17 300.700 7Q287 17 273.300 7Q259.700 17 246 7Q232.300 17 218.700 7Q205 17 191.300 7Q177.700 17 164 7Q150.300 17 136.700 7Q123 17 109.300 7Q95.700 17 82 7Q68.300 17 54.700 7Q41 17 27.300 7Q13.700 17 0 7H-4Z" fill="#B3263A" stroke="#F4C430" strokeWidth="1.600" />
  </>
);
const STAGE = (
  <>
    <rect width="328" height="84" fill="#12402A" />
    <path d="M82 0V68M123 0V68M205 0V68M246 0V68" stroke="#0D3322" strokeWidth="10" />
    <path d="M150 0H178L222 76H106Z" fill="#FFF1CF" opacity=".24" />
    <rect y="67" width="328" height="17" fill="#C99A57" />
    <path d="M0 72.500H328M58 67V72.500M128 67V72.500M214 67V72.500M270 67V72.500M92 72.500V80M176 72.500V80M244 72.500V80" stroke="#A87A3C" strokeWidth="1.200" />
    <ellipse cx="164" cy="75" rx="58" ry="6" fill="#FFF1CF" />
    <rect y="80" width="328" height="4" fill="#6B451D" />
    {CURTAIN}
  </>
);

/** Cada lugar em 328 x 84, como o jurado vê da mesa dele */
const SCENES: Record<Exclude<CriteriaVenue, 'wall' | 'poem'>, SceneArt> = {
  stage: { floor: STAGE },
  mic: { floor: STAGE, prop: <><path d="M191 76V43M183 77H199" stroke="#DCE8EC" strokeWidth="2.400" strokeLinecap="round" /><rect x="187.500" y="32" width="7" height="12" rx="3.500" fill="#DCE8EC" stroke="#12402A" strokeWidth="1" /></> },
  mat: {
    pose: 'win',
    floor: (
      <>
        <rect width="328" height="84" fill="#12402A" />
        <path d="M0 5Q82 17 164 7T328 5" fill="none" stroke="#F4ECDC" strokeWidth="1.500" />
        <path d="M14 7l5 11 7-10zM46 10l6 11 7-11zM80 12l6 10 7-11zM114 11l7 10 6-11zM240 5l7 11 6-10zM274 6l7 11 6-11zM306 6l6 11 7-12z" fill="#F4C430" />
        <path d="M30 9l6 11 7-11zM63 11l6 11 7-11zM97 12l7 10 6-11zM224 4l6 11 7-11zM257 5l6 11 7-11zM290 6l6 11 7-11z" fill="#F4ECDC" />
        <path d="M76 36H252L312 84H16Z" fill="#0E69AA" />
        <path d="M84 41H244L292 80H36Z" fill="none" stroke="#fff" strokeWidth="2.200" />
        <path d="M66 55.500H262M139 41L121 80M189 41L207 80" stroke="#fff" opacity=".28" strokeWidth="1.400" />
        <ellipse cx="164" cy="75" rx="58" ry="6" fill="#fff" opacity=".32" />
      </>
    ),
  },
  // O tablado claro no ginásio: a faixa em volta é de onde não se pode sair
  gym: {
    pose: 'cartwheel',
    floor: (
      <>
        <rect width="328" height="84" fill="#0B4B57" />
        <path d="M11 9H328" stroke="#9FD3D8" strokeWidth="13" strokeDasharray="24 2 24 14" /><path d="M0 9H328" stroke="#0B4B57" strokeWidth="1.400" />
        <path d="M76 36H252L312 84H16Z" fill="#1593A3" />
        <path d="M89 41H239L277 79H51Z" fill="#EAD9B4" stroke="#fff" strokeWidth="2.200" />
      </>
    ),
  },
  // O tatame de placas encaixadas, com os painéis de papel no alto da parede
  kata: {
    pose: 'punch',
    floor: (
      <>
        <rect width="328" height="84" fill="#4A3323" />
        <path d="M0 7H328" stroke="#F3E7C9" strokeWidth="14" />
        <path d="M0 7H328" stroke="#2B1B10" strokeWidth="14" strokeDasharray="3 18 1 19" /><path d="M0 7H328" stroke="#2B1B10" /><path d="M0 15H328" stroke="#2B1B10" strokeWidth="3" />
        <path d="M76 36H252L312 84H16Z" fill="#1D4167" />
        <path d="M100.600 41.700H227.400L258 78.500H70Z" fill="#B93A30" />
        <path d="M69 41.700H259M60.400 48.500H267.600M50.400 56.500H277.600M38 66.300H290M23 78.500H305M164 36V84M134.700 36L114.700 84M193.300 36L213.300 84M105.300 36L65.300 84M222.700 36L262.700 84" fill="none" stroke="#fff" opacity=".3" strokeWidth="1.300" />
      </>
    ),
  },
};

const Sheet = ({ x, y, width, height, turn = 0 }: { x: number; y: number; width: number; height: number; turn?: number }) => (
  <g transform={`rotate(${turn} ${x + width / 2} ${y + height / 2})`}>
    <rect x={x + 2} y={y + 3} width={width} height={height} rx="1.500" fill="#5B3816" />
    <rect x={x} y={y} width={width} height={height} rx="1.500" fill="#FFFDF6" />
  </g>
);

/** A mesa do escritor: a folha da vez no meio, as que faltam ler à esquerda e as lidas à direita */
const Desk = ({ hasNext, hasDone }: { hasNext: boolean; hasDone: boolean }) => (
  <>
    <rect width="328" height="84" fill="#8A5A2B" />
    <path d="M0 20H328M0 45H328M0 68H328" stroke="#6E451D" strokeWidth="1.600" />
    <path d="M18 9q30 5 62 0M238 34q32-5 70 0M12 58q28 4 50 0M250 77q26-4 60 0" fill="none" stroke="#7A4E23" strokeWidth="1.600" />
    {hasNext && <><Sheet x={27} y={20} width={46} height={58} turn={-9} /><Sheet x={31} y={18} width={46} height={58} turn={3} /><path d="M38 30H66M38 38H70M38 46H62M38 54H68" stroke="#9A8F78" strokeWidth="2.400" /></>}
    {hasDone && <><Sheet x={253} y={20} width={46} height={58} turn={8} /><Sheet x={251} y={18} width={46} height={58} turn={-2} /><path d="M262 46l9 9 17-20" fill="none" stroke="#007A2D" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></>}
    <Sheet x={119} y={-14} width={90} height={94} />
    <path d="M131 9H172" stroke="#12402A" strokeWidth="4.500" />
    <path d="M131 22H190M131 32H178M131 42H194M131 52H170M131 62H186" stroke="#3E5A4A" strokeWidth="2.800" />
    <path d="M216 75L242 33" stroke="#C99700" strokeWidth="8" /><path d="M215 74L241 32" stroke="#F4C430" strokeWidth="5" />
    <path d="M241 33L244.500 27.500" stroke="#E98B96" strokeWidth="7" strokeLinecap="round" /><path d="M216.500 73.500L211 82" stroke="#1A1206" strokeWidth="3.600" strokeLinecap="round" />
  </>
);

/** A parede da exposição: a obra da vez no meio, com a luz */
const WALL = (
  <>
    <rect width="328" height="84" fill="#EFE7DA" />
    <rect y="77" width="328" height="7" fill="#C9B79C" /><path d="M0 77H328" stroke="#A8946F" strokeWidth="1.500" />
    <path d="M151 6L108 77H220L177 6Z" fill="#FFE49A" opacity=".75" />
    <path d="M164 0V5M147 6.500H181" stroke="#4A3B2A" strokeWidth="4.500" strokeLinecap="round" />
    <path d="M24 71V73H92V26" fill="none" stroke="#C4B391" strokeWidth="3" /><path d="M238 71V73H306V26" fill="none" stroke="#C4B391" strokeWidth="3" />
    <rect x="25" y="25" width="64" height="44" fill="#F7D9C4" stroke="#8A6B45" strokeWidth="4.500" /><circle cx="57" cy="42" r="8.500" fill="#C9674A" /><path d="M42 66Q42 53 57 53T72 66Z" fill="#2446A0" />
    <rect x="239" y="25" width="64" height="44" fill="#DDEBDD" stroke="#8A6B45" strokeWidth="4.500" /><path d="M271 66V50" stroke="#2F7B3E" strokeWidth="3.500" /><g fill="#DE5A92"><circle cx="271" cy="37" r="5" /><circle cx="263.500" cy="43" r="5" /><circle cx="278.500" cy="43" r="5" /><circle cx="266.500" cy="51" r="5" /><circle cx="275.500" cy="51" r="5" /></g><circle cx="271" cy="45" r="4.500" fill="#F4C430" />
    <path d="M124 78H212" stroke="#B9A57F" strokeWidth="3" />
    <rect x="121" y="15" width="86" height="60" fill="#CFE6F5" stroke="#4A3B2A" strokeWidth="6.500" />
    <circle cx="187" cy="30" r="7" fill="#F4C430" /><path d="M124.500 71.500L148 39L164 57L177 45L203.500 71.500Z" fill="#1E7A38" /><path d="M141 48.700L148 39L155.500 47.500L149 51Z" fill="#FFFDF6" />
  </>
);

interface StageSceneProps {
  /** Nulo: um palco qualquer */
  place: CriteriaVenue | null;
  /** Quem está na luz: uma pessoa, ou duas quando é equipe ou desenho sem nome */
  cast: Performer[];
  /** Quem vem depois, no canto: até duas pessoas */
  queue?: Performer[];
  /** Trabalhos: já tem algum avaliado, na pilha da direita */
  hasDone?: boolean;
  className?: string;
  /** O que fica por cima, como a placa de quem está olhando */
  children?: ReactNode;
}

/** O lugar visto da mesa dos jurados, com quem está se apresentando. Só enfeite: o texto ao lado já diz tudo. */
export function StageScene({ place, cast, queue = [], hasDone = false, className, children }: StageSceneProps) {
  const isWork = place === 'poem' || place === 'wall';
  const { floor, prop, pose = 'stand' } = SCENES[place as keyof typeof SCENES] ?? SCENES.stage;
  const isPair = cast.length > 1;
  return (
    <div className={cn('stage-scene', `is-${place ?? 'stage'}`, className)} aria-hidden>
      <svg viewBox="0 0 328 84" preserveAspectRatio="xMidYMax slice">
        {place === 'poem' ? <Desk hasNext={queue.length > 0} hasDone={hasDone} /> : place === 'wall' ? WALL : floor}
      </svg>
      {!isWork && (
        <>
          {queue.slice(0, 2).map((person, index) => <span key={index} className={`stage-actor is-next-${index + 1}`} style={paint(person.color)}><Figure pose="stand" isWoman={person.isWoman} /></span>)}
          {cast.slice(0, 2).map((person, index) => (
            <span key={index} className={`stage-actor ${isPair ? `is-pair-${index + 1}` : 'is-solo'}`} style={paint(person.color)}><Figure pose={pose} isWoman={person.isWoman} /></span>
          ))}
          {!isPair && prop && <svg viewBox="0 0 328 84" preserveAspectRatio="xMidYMax slice">{prop}</svg>}
        </>
      )}
      {children}
    </div>
  );
}

interface StageSignProps {
  place: CriteriaVenue | null;
  /** Nulo quando ninguém montou a ordem */
  number: number | null;
  name: string;
  /** "Depois: 8 Bia Prates" */
  next?: string;
}

/** A tábua embaixo da cena: quem está na vez e quem vem depois */
export const StageSign = ({ place, number, name, next }: StageSignProps) => (
  <p className={`stage-sign is-${place ?? 'stage'}`}>
    {number !== null && <strong className="stage-number">{number}</strong>}
    <span className="min-w-0 flex-1">
      <strong className="stage-name">{name}</strong>
      {next && <span className="stage-next">{next}</span>}
    </span>
  </p>
);

/** O lugar e a mesa com tantos jurados: a configuração em um desenho */
export const StagePanel = ({ place, panel }: { place: CriteriaVenue | null; panel: number }) => (
  <div className="overflow-hidden rounded-2xl">
    <StageScene place={place} cast={PAIR} />
    <JudgesTable label={panel === 1 ? t('Mesa com 1 jurado') : t`Mesa com ${panel} jurados`} seats={Array.from({ length: panel }, (_, index) => ({ mark: String(index + 1), name: '' }))} />
  </div>
);
