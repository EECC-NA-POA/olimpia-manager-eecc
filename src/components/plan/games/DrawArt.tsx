import type { ReactNode } from 'react';

const WIDTH = 328;
const HEIGHT = 140;
const LINE = { fill: 'none', stroke: '#12402A', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

type Point = [x: number, y: number];
const Dot = ({ at: [x, y], radius, color }: { at: Point; radius: number; color: string }) =>
  <><circle cx={x} cy={y + radius * 0.35} r={radius} fill="#00000030" /><circle cx={x} cy={y} r={radius} fill={color} stroke="#FFFDF6" strokeWidth={radius / 4} /></>;

/** Todos ligados com todos */
function Web({ center: [x, y], reach, dot, colors }: { center: Point; reach: number; dot: number; colors: string[] }) {
  const points = colors.map((_, index): Point => {
    const angle = (index / colors.length) * 2 * Math.PI - (colors.length === 4 ? Math.PI / 4 : Math.PI / 2);
    return colors.length === 1 ? [x, y] : [x + reach * Math.cos(angle), y + reach * Math.sin(angle)];
  });
  const lines = points.flatMap(([x1, y1], index) => points.slice(index + 1).map(([x2, y2]) => `M${x1} ${y1}L${x2} ${y2}`)).join('');
  return <><path d={lines} {...LINE} strokeWidth={Math.max(1, dot / 4)} strokeOpacity=".55" />{points.map((at, index) => <Dot key={index} at={at} radius={dot} color={colors[index]} />)}</>;
}

/** A taça no fim da chave */
const Cup = ({ at: [x, y], size = 1 }: { at: Point; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-7 -8H-12Q-12 -1 -5.500 0M7 -8H12Q12 -1 5.500 0" fill="none" stroke="#A97700" strokeWidth="2.500" />
    <path d="M-8 -11H8V-4Q8 4 0 5Q-8 4 -8 -4Z" fill="#F4B400" stroke="#7A5600" strokeWidth="1.500" /><path d="M0 5V9M-6 10.500H6" stroke="#7A5600" strokeWidth="3" strokeLinecap="round" />
  </g>
);

/** Os grupos e, depois deles, a chave até a final */
function Groups({ colors, count }: { colors: string[]; count: number }) {
  const columns = count <= 4 ? 2 : count <= 9 ? 3 : count <= 16 ? 5 : 6;
  const rows = Math.ceil(count / columns);
  const [width, height] = [224 / columns, HEIGHT / rows];
  const dot = Math.min(7, Math.min(width, height) / 7);
  return (
    <>
      {Array.from({ length: count }, (_, group) => {
        const center: Point = [6 + width * (group % columns + 0.5), height * (Math.floor(group / columns) + 0.5)];
        return <Web key={group} center={center} reach={Math.min(width, height) / 2 - dot - 3} dot={dot} colors={colors.filter((_, index) => index % count === group)} />;
      })}
      <path d="M240 58L252 70L240 82" {...LINE} strokeWidth="4" stroke="#B9C9BF" />
      <path d="M262 28H276V60H276M262 92H276V60M262 48H276M262 112H276V92M276 38H290V102H276M290 70H298" {...LINE} strokeWidth="2.500" />
      <Cup at={[313, 70]} />
    </>
  );
}

/** Metade da chave: quem está sem par na primeira fase passa direto */
function Half({ colors, matches, isRight }: { colors: string[]; matches: number; isRight?: boolean }) {
  const levels = Math.log2(matches) + 1;
  const step = 132 / (levels + 0.6);
  const spacing = HEIGHT / matches;
  const dot = Math.min(7, spacing / 4.6);
  const toX = (level: number) => (level + 0.35) * step + dot;
  const byes = 2 * matches - colors.length;
  const lines: string[] = [];
  const dots: ReactNode[] = [];
  let next = 0;
  for (let match = 0; match < matches; match++) {
    const y = spacing * (match + 0.5);
    // As folgas se espalham pela chave, e não ficam todas em cima
    const isBye = Math.floor(((match + 1) * byes) / matches) > Math.floor((match * byes) / matches);
    if (isBye) dots.push(<Dot key={match} at={[toX(1), y]} radius={dot} color={colors[next++]} />);
    else {
      lines.push(`M${toX(0)} ${y - spacing / 4}H${toX(0.6)}V${y + spacing / 4}H${toX(0)}M${toX(0.6)} ${y}H${toX(1)}`);
      dots.push(<Dot key={match} at={[toX(0), y - spacing / 4]} radius={dot} color={colors[next++]} />, <Dot key={`${match}b`} at={[toX(0), y + spacing / 4]} radius={dot} color={colors[next++]} />);
    }
  }
  for (let level = 1; matches / 2 ** level >= 1; level++) {
    const count = matches / 2 ** level;
    const gap = HEIGHT / count;
    for (let game = 0; game < count; game++) {
      const y = gap * (game + 0.5);
      lines.push(`M${toX(level)} ${y - gap / 4}H${toX(level + 0.6)}V${y + gap / 4}H${toX(level)}M${toX(level + 0.6)} ${y}H${toX(level + 1)}`);
    }
  }
  lines.push(`M${toX(levels - 0.4)} ${HEIGHT / 2}H150`);
  return <g transform={isRight ? `translate(${WIDTH} 0) scale(-1 1)` : undefined}><path d={lines.join('')} {...LINE} strokeWidth={Math.max(1, dot / 3)} />{dots}</g>;
}

interface DrawArtProps {
  /** 0 é só mata-mata, 1 é todos contra todos */
  groupCount: number;
  /** De cada um, com os da mesma sede em sequência */
  colors: string[];
}

/** Como a disputa vai ser: um ponto por pessoa ou equipe, na cor da sede. Quem conta em palavras é a opção ao lado. */
export function DrawArt({ groupCount, colors }: DrawArtProps) {
  // Mais do que isso não se distingue: vira só o jeito da chave
  const shown = colors.slice(0, 64);
  const matches = Math.max(1, 2 ** Math.ceil(Math.log2(shown.length)) / 4);
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" aria-hidden>
      {groupCount === 1 ? <Web center={[WIDTH / 2, HEIGHT / 2]} reach={56} dot={colors.length > 8 ? 7 : 9} colors={colors} />
        : groupCount > 1 ? <Groups colors={colors} count={groupCount} />
        : (
          <>
            <Half colors={shown.filter((_, index) => index % 2 === 0)} matches={matches} /><Half colors={shown.filter((_, index) => index % 2 === 1)} matches={matches} isRight />
            <Cup at={[WIDTH / 2, HEIGHT / 2]} size={1.2} />
          </>
        )}
    </svg>
  );
}
