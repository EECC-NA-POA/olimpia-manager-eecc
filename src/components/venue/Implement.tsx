import { MATERIALS as M } from './materials';
import type { ThrowPlace } from './ThrowField';

/** O que a pessoa lança, na mão da figura `throw`. No mesmo quadro dela, para os dois andarem juntos. */
const DRAWINGS: Record<ThrowPlace, JSX.Element> = {
  sector: <><path d="M-9 14.500L31-1.500" stroke={M.ink} strokeWidth="5" strokeLinecap="round" /><path d="M-9 14.500L31-1.500" stroke="#FFFDF6" strokeWidth="2.400" strokeLinecap="round" /></>,
  ball: <><circle cx="8" cy="5" r="6" fill="#FFFDF6" stroke={M.ink} strokeWidth="1.800" /><path d="M4.500 1.500q3 3.500 0 7M11.500 1.500q-3 3.500 0 7" fill="none" stroke={M.red} strokeWidth="1.400" /></>,
  shot: <><circle cx="8" cy="4.500" r="6.500" fill={M.asphalt} stroke="#FFFDF6" strokeWidth="1.800" /><circle cx="6" cy="2.500" r="1.600" fill="#fff" /></>,
  cage: <g transform="rotate(-24 7 6)"><ellipse cx="7" cy="6" rx="10" ry="4.600" fill={M.concrete} stroke={M.ink} strokeWidth="1.800" /><ellipse cx="7" cy="6" rx="3.600" ry="1.600" fill={M.ink} /></g>,
  hammer: <><path d="M9 7L-7 19" stroke={M.ink} strokeWidth="2" /><circle cx="-9" cy="21" r="6" fill={M.asphalt} stroke="#FFFDF6" strokeWidth="1.800" /></>,
};

export const Implement = ({ place }: { place: ThrowPlace }) => <svg viewBox="0 0 46 44" className="field-implement" aria-hidden>{DRAWINGS[place]}</svg>;
