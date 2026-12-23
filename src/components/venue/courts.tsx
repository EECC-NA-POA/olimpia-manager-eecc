import type { ReactNode } from 'react';
import type { SportVenue } from '@/lib/sports';
import { HOLDING, type Pose, Racket } from './CourtPlayer';
import { Grass } from './Grass';
import { MATERIALS as M } from './materials';
import { paint, type Tint } from './Piece';
import { TABLES } from './tables';

/** Quem não olha para o meio diz quanto está virado, em graus */
type Point = [x: number, y: number, turn?: number];

/** Um lugar de jogo visto de cima, em 328 x 184. Só a metade esquerda é desenhada: a direita é o espelho dela. */
export interface CourtArt {
  /** Em volta, e a borda grossa embaixo */
  floor: string;
  rim: string;
  /** A placa de "Livre", funda */
  hole: string;
  /** Embaixo de tudo, sem espelho. O gramado precisa de um id único na página. */
  ground?: (id: string) => ReactNode;
  half: ReactNode;
  middle?: ReactNode;
  /** Onde fica cada um, do lado esquerdo. Sem `pair`, a dupla usa os mesmos lugares. */
  players: Point[];
  pair?: Point[];
  /** Joga uma pessoa, uma dupla ou uma equipe: aparecem tantos quantos são, na ordem daqui, e todos quando não se sabe */
  isAnySize?: boolean;
  /** Sem a placa com o nome embaixo, descem tanto e ficam no meio. Quem tem gol ou corda fica no lugar. */
  drop?: number;
  scale: number;
  /** A mesa não enche o quadro: fica no alto, com as placas ou o placar embaixo. Sem eles, chega mais perto tantas vezes. */
  zoom?: number;
  /** A mesa na faixa do grupo, com 92 de altura. O zero é o meio, entre as duas placas, e o tampo vai até as pontas. */
  band?: ReactNode;
  /** Chão claro pede contorno escuro */
  isLight?: boolean;
  /** Raquete na mão */
  gear?: ReactNode;
  /** Quando não está correndo */
  pose?: Pose;
  /** O que cada lado já jogou, da cor dele */
  pieces?: [left: ReactNode, right: ReactNode];
}

const LINE = { fill: 'none', stroke: M.line, strokeWidth: 2 };
const EDGE = { ...LINE, strokeWidth: 2.5 };
const DARK = { ...LINE, stroke: M.ink };
const DARK_EDGE = { ...EDGE, stroke: M.ink };

const Court = ({ color, x = 20, y = 20 }: { color: string; x?: number; y?: number }) =>
  <rect x={x} y={y} width={164 - x} height={184 - 2 * y} fill={color} />;

const Net = ({ top = 8 }: { top?: number }) => (
  <>
    <path d={`M169 ${top + 5}V${188 - top}`} stroke="#00000038" strokeWidth="5" />
    <path d={`M164 ${top}V${184 - top}`} stroke="#fff" strokeWidth="6" />
    <path d={`M164 ${top}V${184 - top}`} stroke={M.ink} strokeWidth="2" strokeDasharray="3 3" />
    <circle cx="164" cy={top} r="4.5" fill={M.ink} /><circle cx="164" cy={184 - top} r="4.5" fill={M.ink} />
  </>
);

/** A linha do meio e o círculo dela */
const Center = ({ radius, ...line }: { radius?: number } & typeof LINE) =>
  <><path d="M164 20V164" {...line} />{radius && <><circle cx="164" cy="92" r={radius} {...line} /><circle cx="164" cy="92" r="2.5" fill={line.stroke} /></>}</>;

const Goal = ({ stripes }: { stripes?: string }) => (
  <>
    <rect x="9" y="80" width="11" height="24" fill="#ffffff59" />
    <path d="M12 80V104M16 80V104M9 86H20M9 92H20M9 98H20" stroke="#ffffffa6" strokeWidth=".8" />
    <path d="M20 80.500H9V103.500H20" fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
    {stripes && <path d="M20 80.500H9V103.500H20" fill="none" stroke={stripes} strokeWidth="3" strokeDasharray="4 4" strokeLinejoin="round" />}
  </>
);

const GRAINS: Point[] = [
  [10, 30], [32, 12], [58, 8], [92, 13], [128, 9], [150, 32], [9, 74], [12, 118], [34, 172], [70, 176], [112, 173], [148, 170],
  [40, 40], [66, 58], [98, 34], [126, 66], [44, 88], [84, 96], [112, 118], [54, 126], [138, 104], [34, 146], [90, 148], [128, 144],
];
const Sand = () => (
  <>
    {GRAINS.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="1.3" fill={M.sandDark} />)}
    <path d="M52 78q7-5 14 0t14 0M104 96q7-5 14 0t14 0M36 112q7-5 14 0t14 0" fill="none" stroke={M.sandDark} strokeWidth="1.6" strokeLinecap="round" />
    <path d="M164 21.500H20V162.500H164" fill="none" stroke="#00000026" strokeWidth="4" transform="translate(0 2.500)" />
    <path d="M164 20H20V164H164" fill="none" stroke={M.mat} strokeWidth="4" />
  </>
);

/** Um cone de treino, visto de cima */
const Cone = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}><circle cx="1" cy="2.500" r="6" fill="#00000040" /><circle r="6" fill="#F2C84B" stroke={M.ink} /><circle r="3.200" fill="#fff" stroke="#C99A1E" /></g>
);
const Flag = ({ x, y, color }: { x: number; y: number; color: string }) =>
  <><path d={`M${x} ${y}V${y - 11}`} stroke={M.ink} strokeWidth="1.500" strokeLinecap="round" /><path d={`M${x} ${y - 11}l10 3.500-10 3.500z`} fill={color} stroke={M.ink} strokeWidth=".8" strokeLinejoin="round" /></>;

/** As bochas que um lado já jogou */
const Bowls = ({ at }: { at: [number, number][] }) => (
  <>{at.map(([x, y]) => <g key={`${x} ${y}`} transform={`translate(${x} ${y})`}><ellipse cx="1" cy="2.500" rx="6" ry="5.500" fill="#00000038" /><circle r="6" fill="var(--front)" stroke="var(--back)" strokeWidth="1.500" /><path d="M-3-2.500a4 4 0 0 1 4-1.500" fill="none" stroke="#ffffffb3" strokeWidth="1.300" strokeLinecap="round" /></g>)}</>
);

/** A corda anda com a fita quando alguém ganha a puxada */
const Rope = () => (
  <g className="court-pull">
    <path d="M-40 70H368" stroke="#00000038" strokeWidth="6" /><path d="M-40 67H368" stroke="#5A3A17" strokeWidth="6" /><path d="M-40 67H368" stroke="#F4E6C4" strokeWidth="3.500" strokeDasharray="7 3" />
    <rect x="159" y="54" width="10" height="26" rx="2" fill={M.red} stroke="#fff" strokeWidth="2" />
  </g>
);

/** Área do futsal e do handebol: a mesma medida, com 6 m */
const AREA = 'M20 38A43.200 43.200 0 0 1 63.200 81.200V102.800A43.200 43.200 0 0 1 20 146';

/** O tatame com as emendas: a área de luta no meio, e a de segurança em volta */
const Mats = () => (
  <>
    <path d="M20 0V184M56 0V184M92 0V184M128 0V184M0 20H164M0 56H164M0 92H164M0 128H164M0 164H164" stroke="#9A1F18" strokeWidth="1.500" />
    <rect x="84" y="20" width="80" height="144" fill="#F2C84B" /><path d="M108 20V164M136 20V164M84 56H164M84 92H164M84 128H164" stroke="#D9AC2B" strokeWidth="1.500" />
    <path d="M164 20H84V164H164" {...EDGE} />
  </>
);

const TENNIS_COURT = <><Court color={M.track} y={25.5} /><path d="M164 25.500H20V158.500H164" {...EDGE} /><path d="M20 42.200H164M20 141.800H164M86.500 42.200V141.800M86.500 92H164M20 92H26" {...LINE} /></>;
const SAND_COURT = { floor: M.sand, rim: '#B4955A', hole: '#8A6A2E', half: <Sand />, middle: <Net />, isLight: true };

export const COURTS: Record<SportVenue, CourtArt> = {
  volley: {
    floor: '#A9C9E8', rim: '#7196BC', hole: '#17497F', scale: 1.35,
    half: <><Court color="#1F5FA6" /><rect x="116" y="20" width="48" height="144" fill="#2D72BF" /><path d="M164 20H20V164H164" {...EDGE} /><path d="M116 20V164" {...LINE} /><path d="M116 10V20M116 164V174" stroke="#fff" strokeWidth="2" strokeDasharray="3 2.500" /></>,
    middle: <Net />,
    players: [[142, 40], [146, 70], [142, 100], [84, 36], [66, 68], [84, 100]], drop: 23,
  },
  beach: { ...SAND_COURT, scale: 1.7, players: [[122, 50], [66, 84]], drop: 25 },
  futsal: {
    floor: M.track, rim: '#7C2F1A', hole: '#165A3E', scale: 1.35,
    half: (
      <>
        <Court color="#1F7A55" /><path d={`${AREA}Z`} fill="#186345" />
        <path d="M164 20H20V164H164" {...EDGE} /><path d={AREA} {...LINE} />
        <circle cx="63.200" cy="92" r="2.200" fill="#fff" /><circle cx="92" cy="92" r="2.200" fill="#fff" /><Goal stripes={M.red} />
      </>
    ),
    middle: <Center radius={21.6} {...LINE} />,
    players: [[31, 92], [80, 44], [80, 104], [128, 54], [124, 98]],
  },
  pitch: {
    floor: M.grassB, rim: '#174A24', hole: '#1F5A2C', scale: 1.05,
    ground: id => <Grass id={id} width={328} height={184} stripe={20.5} />,
    half: (
      <>
        <path d="M164 20H20V164H164" {...EDGE} />
        <path d="M20 33.900H67.500V150.100H20M20 65.600H35.800V118.400H20M67.500 70.900A26.400 26.400 0 0 1 67.500 113.100M20 26A6 6 0 0 0 26 20M20 158A6 6 0 0 1 26 164" {...LINE} />
        <circle cx="51.700" cy="92" r="2.200" fill="#fff" /><Goal />
      </>
    ),
    middle: <Center radius={26.4} {...LINE} />,
    players: [[29, 92], [60, 32], [55, 58], [55, 88], [60, 110], [98, 34], [94, 60], [94, 88], [98, 110], [138, 58], [140, 96]],
  },
  beachSoccer: {
    floor: M.sand, rim: '#B4955A', hole: '#8A6A2E', scale: 1.35, isLight: true,
    // Na areia não se risca o campo: as bandeiras de fora dizem onde é a área e onde é o meio
    half: <><Sand /><Goal stripes={M.red} /><Flag x={88} y={14} color="#F2C84B" /><Flag x={88} y={180} color="#F2C84B" /></>,
    middle: <><Flag x={164} y={14} color={M.red} /><Flag x={164} y={180} color={M.red} /><ellipse cx="165" cy="95" rx="7" ry="6" fill="#00000030" /><circle cx="164" cy="92" r="6" fill="#fff" stroke={M.ink} strokeWidth="1.500" /><path d="M164 89l2.900 2.100-1.100 3.400h-3.600l-1.100-3.400z" fill={M.ink} /></>,
    players: [[31, 92], [80, 44], [80, 104], [128, 54], [124, 98]],
  },
  basket: {
    floor: '#8A3B22', rim: '#5C2413', hole: '#7A4E1E', scale: 1.35, isLight: true,
    half: (
      <>
        <Court color={M.wood} x={29.6} />
        <path d="M29.600 32H164M29.600 56H164M29.600 80H164M29.600 104H164M29.600 128H164M29.600 152H164" stroke={M.woodDark} strokeWidth="12" />
        <path d="M70 20V32M118 32V44M50 44V56M140 56V68M94 68V80M120 104V116M60 116V128M146 128V140M84 140V152M110 152V164" stroke="#B98847" strokeWidth="1" />
        <rect x="29.600" y="68.500" width="55.700" height="47" fill="#8A3B22" />
        <path d="M29.600 28.600H58.300A64.800 64.800 0 0 1 58.300 155.400H29.600" {...DARK} /><path d="M29.600 68.500H85.300V115.500H29.600M85.300 74.700A17.300 17.300 0 0 1 85.300 109.300" {...DARK} />
        <path d="M164 20H29.600V164H164" {...DARK_EDGE} /><path d="M85.300 74.700A17.300 17.300 0 0 0 85.300 109.300" {...LINE} strokeDasharray="4 3" />
        <path d="M22 92H41" stroke={M.ink} strokeWidth="3" /><path d="M41.100 81V103" stroke="#fff" strokeWidth="3.500" /><circle cx="47.500" cy="92" r="4.200" fill="#ffffff40" stroke="#E5484D" strokeWidth="2.200" />
      </>
    ),
    middle: <Center radius={17.3} {...DARK} />,
    players: [[62, 48], [100, 36], [106, 76], [138, 50], [138, 102]], drop: 28,
  },
  handball: {
    floor: M.deck, rim: '#A9BFC8', hole: '#0A5563', scale: 1.2,
    half: (
      <>
        <Court color="#0F7485" /><path d={`${AREA}Z`} fill="#F0C23A" /><path d="M164 20H20V164H164" {...EDGE} /><path d={AREA} {...LINE} />
        <path d="M41.300 20A64.800 64.800 0 0 1 84.800 81.200V102.800A64.800 64.800 0 0 1 41.300 164" {...LINE} strokeDasharray="7 5" /><path d="M70.400 88.400V95.600" {...EDGE} /><Goal stripes={M.red} />
      </>
    ),
    middle: <Center {...LINE} />,
    players: [[31, 92], [54, 32], [74, 50], [82, 74], [78, 101], [120, 44], [132, 84]],
  },
  dodgeball: {
    floor: M.asphalt, rim: '#1F2429', hole: '#5B666B', scale: 1.25, isLight: true,
    half: (
      <>
        <Court color={M.concrete} />
        <path d="M20 32L32 20M20 48L48 20M20 64L56 28M20 80L56 44M20 96L56 60M20 112L56 76M20 128L56 92M20 144L56 108M20 160L56 124M32 164L56 140M48 164L56 156" stroke="#A3AEB3" strokeWidth="5" />
        <path d="M56 20V164" {...DARK} /><path d="M164 20H20V164H164" {...DARK_EDGE} />
      </>
    ),
    middle: (
      <>
        <path d="M164 20V164" {...DARK_EDGE} /><ellipse cx="165.500" cy="96" rx="9" ry="8" fill="#00000038" />
        <circle cx="164" cy="92" r="9" fill={M.red} stroke="#fff" strokeWidth="2" /><path d="M158 88a8 8 0 0 1 7-3" fill="none" stroke="#ffffffb3" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
    players: [[80, 38], [112, 34], [142, 46], [92, 70], [122, 76], [82, 102], [140, 104]], drop: 25,
  },
  bocce: {
    floor: M.grassB, rim: '#174A24', hole: '#1F5A2C', scale: 1.7, zoom: 1.05, isLight: true, pose: HOLDING, gear: <circle cx="8.500" cy="1" r="3" fill="var(--front)" stroke={M.ink} strokeWidth=".8" />,
    ground: id => <Grass id={id} width={328} height={240} y={-40} stripe={20.5} />,
    half: (
      <>
        <path d="M164 32H9V112H164Z" fill="#00000033" /><path d="M164 28H9V108H164Z" fill="#6E4520" /><path d="M164 28H9V103H164Z" fill="#A56E38" /><path d="M164 36H17V95H164Z" fill="#DDA66A" />
        <path d="M164 36H17V95" fill="none" stroke="#00000030" strokeWidth="5" /><path d="M57 28V36M111 28V36M57 95V108M111 95V108M9 65H17" stroke="#6E4520" strokeWidth="1.500" />
        <path d="M28 46h.01M40 87h.01M54 50h.01M71 44h.01M78 84h.01M95 56h.01M102 90h.01M113 45h.01M126 84h.01M133 62h.01M143 90h.01M155 43h.01M24 78h.01M97 73h.01" stroke="#BE8549" strokeWidth="2.200" strokeLinecap="round" />
        <path d="M88 38.500V95" {...LINE} />
      </>
    ),
    middle: <><ellipse cx="165.500" cy="67.500" rx="4.500" ry="4" fill="#00000045" /><circle cx="164" cy="65" r="4.300" fill="#fff" stroke={M.ink} /></>,
    players: [[58, 65], [76, 19, 90], [38, 19, 90]], isAnySize: true,
    pieces: [<Bowls key="a" at={[[145, 52], [150, 79], [118, 71]]} />, <Bowls key="b" at={[[149, 61], [136, 46], [108, 82]]} />],
  },
  field: {
    floor: '#4A5A6B', rim: '#2A3642', hole: '#2A3642', scale: 1.55,
    half: (
      <>
        <Court color="#5B6E82" /><path d="M164 20H20V164H164" {...EDGE} />
        {[[20, 20], [20, 164], [92, 20], [92, 164]].map(([x, y]) => <Cone key={`${x} ${y}`} x={x} y={y} />)}
      </>
    ),
    middle: <><path d="M164 32V152" {...LINE} strokeDasharray="9 8" strokeLinecap="round" /><Cone x={164} y={20} /><Cone x={164} y={164} /></>,
    players: [[76, 66], [124, 46], [122, 92], [44, 40]], isAnySize: true, drop: 24,
  },
  tug: {
    floor: M.grassB, rim: '#174A24', hole: '#1F5A2C', scale: 1.4, isLight: true,
    ground: id => <Grass id={id} width={328} height={184} stripe={20.5} />,
    half: (
      <>
        <rect y="26" width="164" height="82" fill={M.sandDark} /><path d="M0 26H164M0 108H164" stroke="#A98F58" strokeWidth="3" />
        <path d="M14 36h.01M40 100h.01M58 35h.01M88 99h.01M112 37h.01M146 100h.01M150 35h.01" stroke="#A98F58" strokeWidth="3" strokeLinecap="round" />
        <path d="M132 27V107" stroke="#fff" strokeWidth="3" />
      </>
    ),
    middle: <><path d="M164 27V107" stroke={M.ink} strokeWidth="2" strokeDasharray="5 4" /><Rope /></>,
    players: [[118, 58], [102, 76], [86, 58], [70, 76], [54, 58], [38, 76], [22, 58]],
  },
  table: {
    floor: M.deck, rim: '#A9BFC8', hole: '#0A3F69', scale: 1.9, isLight: true,
    half: (
      <>
        <path d="M164 34H50V166H164Z" fill="#B4C8D0" /><path d="M164 24H50V152H164Z" fill="#0E5A95" /><path d="M164 152H50V158H164Z" fill="#083A62" />
        <path d="M164 25.500H51.500V150.500H164" {...EDGE} strokeWidth="3" /><path d="M50 88H164" {...LINE} strokeWidth="1.500" />
      </>
    ),
    middle: <Net top={16} />,
    players: [[27, 74]], pair: [[27, 42], [27, 88]], drop: 14,
    gear: <Racket fill="#CF3430" />,
  },
  tennis: { floor: '#8A3B22', rim: '#5C2413', hole: '#7A331C', half: TENNIS_COURT, middle: <Net top={14} />, scale: 1.8, players: [[44, 72]], drop: 20, pair: [[44, 78], [124, 58]], gear: <Racket /> },
  badminton: {
    floor: '#0A5446', rim: '#063429', hole: '#0A5446', scale: 1.8,
    half: <><Court color="#0F7564" y={26.4} /><path d="M164 26.400H20V157.600H164" {...EDGE} /><path d="M20 36.300H164M20 147.700H164M36.300 26.400V157.600M121.400 26.400V157.600M20 92H121.400" {...LINE} /></>,
    middle: <Net top={20} />, players: [[80, 68]], drop: 24, pair: [[104, 58], [58, 92]], gear: <Racket />,
  },
  peteca: {
    floor: '#46377A', rim: '#2B2150', hole: '#46377A', scale: 1.8,
    half: <><Court color="#5E4B9A" /><path d="M164 20H20V164H164" {...EDGE} /><path d="M20 39.200H164M20 144.800H164" {...LINE} /></>,
    middle: <Net top={12} />, players: [[92, 72]], drop: 20, pair: [[116, 58], [62, 88]],
  },
  paddle: { ...SAND_COURT, scale: 1.8, players: [[70, 76]], drop: 16, pair: [[120, 54], [62, 86]], gear: <Racket fill={M.deep} /> },
  ...TABLES,
  judo: { floor: '#B3261E', rim: '#7C1912', hole: '#7C1912', half: <Mats />, scale: 2.5, players: [[131, 62]], drop: 30, isLight: true },
  tatami: { floor: '#B3261E', rim: '#7C1912', hole: '#7C1912', half: <Mats />, scale: 2.5, players: [[131, 62]], drop: 30, isLight: true },
  wrestling: {
    floor: '#2446A0', rim: '#142A66', hole: '#142A66', scale: 2.5, isLight: true,
    half: <><path d="M164 18A74 74 0 0 0 164 166Z" fill="#B3261E" /><path d="M164 34A58 58 0 0 0 164 150Z" fill="#F2C84B" /></>,
    middle: <circle cx="164" cy="92" r="9" fill="none" stroke="#B3261E" strokeWidth="2.500" />,
    players: [[131, 60]], drop: 32,
  },
};

const WHITE_SUIT: Tint = ['#FFFFFF', '#B9C1C7'];
/** Na luta a cor é a da roupa, do primeiro e do segundo do jogo */
export const SUITS: Partial<Record<SportVenue, [Tint, Tint]>> = { judo: [WHITE_SUIT, 2], tatami: [0, 2], wrestling: [0, 2] };

type Owner = { id: string; branchName: string } | null | undefined;

/** As cores do primeiro e do segundo do jogo, as mesmas em toda tela: a da roupa na luta, a da sede nos outros. `getColor` é o de `getTeamColors`, com as sedes de todos. */
export function getPairColors(venue: SportVenue, [first, second]: [Owner, Owner], getColor: (branch: string) => number): [Tint, Tint] {
  if (SUITS[venue]) return SUITS[venue]!;
  const [a, b] = [first, second].map(owner => owner ? getColor(owner.branchName) : 0);
  if (!first || !second || paint(a)['--front'] !== paint(b)['--front']) return [a, b];
  // Duas da mesma sede: uma delas usa a cor seguinte, sempre a mesma
  return first.id < second.id ? [a, b + 1] : [a + 1, b];
}
