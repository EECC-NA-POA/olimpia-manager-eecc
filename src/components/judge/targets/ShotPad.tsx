import { type CSSProperties, useEffect, useState } from 'react';
import { getShotPaint } from '@/components/venue/shotPaint';
import { countBalls, getShotByKey, placeShot } from '@/lib/targetLaunch';
import { getShotKeys, getStandingPins, isBowling, MISS, PINS, type TargetRules } from '@/lib/targets';
import { t, tAs } from '@/i18n/t';

interface ShotPadProps {
  rules: TargetRules;
  round: number;
  shots: string[];
  /** Série feita: a tecla só troca a flecha escolhida */
  isDone: boolean;
  /** Teclas a piscar: a cor em que a pessoa tocou no desenho */
  hint: string[];
  /** Outra janela por cima: o teclado do computador é dela */
  isPaused: boolean;
  onShot: (shots: string[]) => void;
  /** A tecla de apagar do computador */
  onUndo: () => void;
}

/** O nome do lance, embaixo do número: strike, spare, erro */
function getCaption(rules: TargetRules, key: string, standing: number): string | null {
  if (isBowling(rules)) return Number(key) === standing ? standing === PINS ? t('strike') : t('spare') : null;
  if (key === MISS) return t('erro');
  if (key === '0') return rules.venue === 'range' ? t('erro') : t('fora');
  return rules.venue === 'pegs' && rules.values?.length === 1 ? tAs('argola')`entrou` : null;
}

/** Os quadrinhos da série e as teclas, da cor de cada anel: é o alvo desenrolado, do centro para fora */
export function ShotPad({ rules, round, shots, isDone, hint, isPaused, onShot, onUndo }: ShotPadProps) {
  // Qual flecha a próxima tecla troca. Nulo: ela põe mais uma.
  const [picked, setPicked] = useState<number | null>(null);
  const { venue } = rules;
  const keys = getShotKeys(rules)!;
  const count = countBalls(rules, shots, round);
  // "Não atirou" ou só a soma: não há flecha para trocar, e a série começa do zero
  const isOpen = !isDone || shots.length === 0;
  const canType = isOpen || picked !== null;
  const standing = isBowling(rules) ? getStandingPins(shots.slice(0, picked ?? shots.length)) : Infinity;
  const isBlocked = (key: string) => !canType || Number(key) > standing;

  const press = (key: string) => {
    if (isBlocked(key)) return;
    onShot(placeShot(rules, shots, key, picked));
    setPicked(null);
  };

  useEffect(() => {
    if (isPaused) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Backspace' && !event.repeat) return onUndo();
      const shot = event.ctrlKey || event.metaKey || event.altKey ? null : getShotByKey(rules, event.key);
      if (!shot) return;
      press(shot);
      event.preventDefault();
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  });

  const columns = keys.length > 9 ? 4 : keys.length > 2 ? 3 : 2;
  return (
    <>
      <div className={`range-squares ${count > 6 ? 'has-two' : ''}`} style={{ '--count': count > 6 ? Math.ceil(count / 2) : count } as CSSProperties} role="group" aria-label={t('O que já foi lançado')}>
        {Array.from({ length: count }, (_, index) => {
          const shot = shots[index];
          const isNext = picked === null ? isOpen && index === shots.length : picked === index;
          if (shot === undefined) return <span key={index} className={isNext ? 'is-next' : ''} aria-hidden />;
          return (
            <button key={index} type="button" aria-pressed={picked === index} aria-label={t`${shot}. Trocar`} style={getShotPaint(venue, shot)} className={isNext ? 'is-next' : ''} onClick={() => setPicked(picked === index ? null : index)}>
              {shot}
            </button>
          );
        })}
      </div>
      <div className="range-keys" style={{ '--columns': columns, '--rows': Math.ceil(keys.length / columns) } as CSSProperties} role="group" aria-label={t('Teclado')}>
        {keys.map(key => {
          const caption = getCaption(rules, key, standing);
          return (
            <button key={key} type="button" disabled={isBlocked(key)} className={hint.includes(key) ? 'is-hint' : ''} style={getShotPaint(venue, key)} onClick={() => press(key)}>
              {key}
              {caption && <small>{caption}</small>}
            </button>
          );
        })}
      </div>
    </>
  );
}
