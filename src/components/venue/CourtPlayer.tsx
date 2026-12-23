import type { ReactNode } from 'react';

const HAIR = '#2B1D12';
const TIE = '#FFFDF6';

interface PlayerProps { isWoman: boolean; skin: string }

/** Como a pessoa está, vista de cima e olhando para a direita */
export interface Pose {
  arms: string;
  /** Sentado, os pés ficam embaixo da mesa */
  feet?: ReactNode;
  /** O banco */
  seat?: ReactNode;
}
const RUNNING: Pose = {
  arms: 'M0 6.200Q3 8.600 6.200 6.200M0 -6.200Q-2.600 -8.400 -5 -6.400',
  feet: <><ellipse cx="5" cy="-2.600" rx="2.800" ry="1.700" /><ellipse cx="-4.600" cy="2.600" rx="2.600" ry="1.700" /></>,
};
/** Os dois braços em cima da mesa */
export const SEATED: Pose = {
  arms: 'M.5 -6.200Q5 -8 9.500 -4.200M.5 6.200Q5 8 9.500 4.200',
  seat: <><rect x="-8.500" y="-6.500" width="13" height="14.500" rx="3.500" fill="#00000038" /><rect x="-8.500" y="-7.200" width="13" height="14.400" rx="3.500" fill="#7A4B22" /><rect x="-8.500" y="-7.200" width="13" height="13" rx="3.500" fill="#A8703A" /></>,
};
/** Em pé, com os braços na frente do corpo */
export const HOLDING: Pose = {
  arms: 'M.5 -6.200Q5 -7.500 6.500 -2.500M.5 6.200Q5 8 7.500 4',
  feet: <><ellipse cx="2.500" cy="-3.600" rx="2.800" ry="1.700" /><ellipse cx="2.500" cy="3.600" rx="2.800" ry="1.700" /></>,
};

/** A mulher tem o cabelo preso. O que está na mão fica embaixo dela. */
export function Player({ isWoman, skin, racket, pose = RUNNING }: PlayerProps & { racket?: ReactNode; pose?: Pose }) {
  const { arms, feet, seat } = pose;
  const tail = 'M-3 0Q-6.800 -1.800 -8.200 1.800';
  return (
    <>
      {seat}
      <ellipse className="court-shade" cx=".5" cy="2.600" rx="6.500" ry="8.600" />
      <g className="court-cut">{feet}<ellipse rx="3.800" ry="7.200" /><path d={arms} />{isWoman && <path d={tail} />}</g>
      <g fill="#28333A">{feet}</g>
      {racket}
      <path d={arms} fill="none" stroke={skin} strokeWidth="2.500" strokeLinecap="round" />
      <ellipse rx="3.800" ry="7.200" fill="var(--back)" /><ellipse cx=".9" rx="2.900" ry="7" fill="var(--front)" />
      {isWoman ? <path d={tail} fill="none" stroke={HAIR} strokeWidth="2.700" strokeLinecap="round" /> : <ellipse cx=".5" rx="1.400" ry="4" fill={skin} />}
      <circle r="3.500" fill={HAIR} /><path d="M-1 -2Q.9 -2.700 2 -1.200" fill="none" stroke="#ffffff59" strokeWidth=".8" strokeLinecap="round" />
      {isWoman && <circle cx="-3.600" r="1.200" fill={TIE} />}
    </>
  );
}

/** De quimono ou de malha, com os braços para a frente, segurando quem está do outro lado */
export function Fighter({ isWoman, skin, hasSleeves }: PlayerProps & { hasSleeves: boolean }) {
  const arms = 'M1 -6Q6 -7.600 12.500 -4M1 6Q6 7.600 12.500 4';
  const tail = 'M-3 0Q-6.600 -1.800 -7.800 1.800';
  const feet = <><ellipse cx="-4.200" cy="-4.200" rx="2.600" ry="1.700" /><ellipse cx="-5.200" cy="4.200" rx="2.600" ry="1.700" /></>;
  return (
    <>
      <ellipse className="court-shade" cx="1.500" cy="2.400" rx="9" ry="8.800" />
      <g className="court-cut">{feet}<ellipse rx="4.600" ry="7.600" /><path d={arms} />{isWoman && <path d={tail} />}</g>
      <g fill={skin}>{feet}</g>
      <path d={arms} fill="none" stroke={skin} strokeWidth="2.600" strokeLinecap="round" />
      {hasSleeves && <path d="M1 -6Q5 -7.300 9.500 -5.500M1 6Q5 7.300 9.500 5.500" fill="none" stroke="var(--front)" strokeWidth="3.600" strokeLinecap="round" />}
      <ellipse rx="4.600" ry="7.600" fill="var(--back)" /><ellipse cx="1" rx="3.500" ry="7.300" fill="var(--front)" />
      {hasSleeves && <path d="M.5 -5.500Q4 -3.500 4.400 0Q4 3.500 .5 5.500" fill="none" stroke="var(--back)" strokeWidth="1" />}
      {isWoman ? <path d={tail} fill="none" stroke={HAIR} strokeWidth="2.700" strokeLinecap="round" /> : <ellipse cx=".5" rx="1.400" ry="4" fill={skin} />}
      <circle r="3.500" fill={HAIR} /><path d="M-1 -2Q.9 -2.700 2 -1.200" fill="none" stroke="#ffffff59" strokeWidth=".8" strokeLinecap="round" />
      {isWoman && <circle cx="-3.600" r="1.200" fill={TIE} />}
    </>
  );
}

const Strings = () => <path d="M10 5.300V11.700M12.500 4.200V12.800M15 5.300V11.700M8.500 7H16.500M8.500 10H16.500" stroke="#fff" strokeWidth=".6" />;

/** `fill` nulo é a raquete de cordas */
export const Racket = ({ fill }: { fill?: string }) => (
  <>
    <path d="M5.500 6.400L9 7.500" stroke="#7A4A20" strokeWidth="2.400" strokeLinecap="round" />
    <circle cx="12.500" cy="8.500" r="4.600" fill={fill ?? '#ffffff26'} stroke="#fff" strokeWidth="1.500" />
    {!fill && <Strings />}
  </>
);
