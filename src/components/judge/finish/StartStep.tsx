import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { type BibPiece } from '@/components/venue/Bib';
import { SmallCrowd, StartBoard, StartScene } from '@/components/venue/StartBoard';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { depart, listTurns, listWaitingTurns, readStartHour, showTime } from '@/lib/finish';
import { countEntrants, describeTurn, toSentence } from '@/lib/planText';
import type { Instant } from '@/lib/race';
import { cn } from '@/lib/utils';
import { InstantButton } from '../InstantButton';
import { MeasureKeypad } from '../MeasureKeypad';
import type { Finish } from './useFinish';
import { bit, rich, t } from '@/i18n/t';

export type StartQuestion = 'absent' | 'hour' | 'other' | null;

interface StartStepProps {
  finish: Finish;
  question: StartQuestion;
  onQuestion: (question: StartQuestion) => void;
}

/** No celular mais estreito, uma linha de papéis. O LARGOU não pode sair da tela. */
const ROW = 9;

/** Antes da largada: quem está na linha e o LARGOU */
export function StartStep({ finish, question, onQuestion }: StartStepProps) {
  const { draft, change, racers, races, raceNames, venue, text, isTeam, others, retryOthers } = finish;
  const [digits, setDigits] = useState('');
  const turn = listWaitingTurns(draft, racers)[0] ?? listTurns(draft, racers)[0];
  if (!turn) return <p className="py-10 text-center">{finish.isReady ? t('Ninguém para largar ainda.') : t('Carregando quem larga...')}</p>;

  const start = (at: Instant) => change(current => depart(
    { ...current, start: at, hasLeft: false, before: finish.settled }, turn, 0,
  ));
  const toBib = (racer: typeof turn.racers[number]): BibPiece => {
    const { branchName, isWoman } = finish.getEntrant(racer);
    const isAbsent = draft.absent.includes(racer.key);
    return {
      name: racer.name, number: racer.number, isWoman, detail: isAbsent ? t('faltou') : branchName, color: finish.getColor(branchName),
      race: draft.races.indexOf(racer.raceId), tone: isAbsent ? 'muted' : undefined,
    };
  };
  const count = countEntrants(turn.racers.length, isTeam);
  const absentCount = turn.racers.filter(({ key }) => draft.absent.includes(key)).length;

  if (question === 'absent') {
    return (
      <>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
          <StartBoard
            venue={venue}
            label={t('Quem larga')}
            races={races.map(({ modality }) => raceNames.get(modality.id)!)}
            people={turn.racers.map(racer => ({
              ...toBib(racer),
              onPick: () => change(current => ({
                ...current,
                absent: current.absent.includes(racer.key) ? current.absent.filter(key => key !== racer.key) : [...current.absent, racer.key],
              })),
            }))}
          />
        </div>
        <Button className="h-14 shrink-0 text-lg font-bold" onClick={() => onQuestion(null)}>
          {absentCount === 0 ? t('Ninguém faltou') : t`Pronto: ${absentCount === 1 ? bit`1 faltou` : bit`${absentCount} faltaram`}`}
        </Button>
      </>
    );
  }
  if (question === 'hour') {
    const hour = digits ? readStartHour(digits, Date.now()) : null;
    const [, hours, minutes, seconds] = digits.padStart(6, '0').match(/(..)(..)(..)/)!;
    const typed = `${Number(hours)}:${minutes}:${seconds}`;
    const confirm = () => { if (hour !== null) start({ mono: performance.now() - (Date.now() - hour), wall: hour }); };
    return (
      <>
        <div className="my-auto text-center" aria-live="polite">
          <p className="font-display text-6xl font-bold tabular-nums">{typed}</p>
          <p className="min-h-6">{!digits ? t('Hora, minuto e segundo. 80215 é 8:02:15.') : hour === null ? t('Esta hora ainda não chegou.') : t`Faz ${showTime(Date.now() - hour)}.`}</p>
        </div>
        <MeasureKeypad digits={digits} onChange={setDigits} onEnter={confirm} isPaused={false} maxDigits={6} />
        <Button className="h-14 shrink-0 text-lg font-bold" disabled={hour === null} onClick={confirm}>{hour === null ? t('Digite a hora') : t`Largou às ${typed}`}</Button>
      </>
    );
  }
  if (question === 'other') {
    const choices = others.filter(({ modalityId }) => !draft.races.includes(modalityId));
    return (
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1">
        {!finish.knowsOthers ? (
          <div className="space-y-3 py-6 text-center">
            <p>{t('Não deu para ver se outra prova larga junto. Confira a internet.')}</p>
            <Button variant="outline" className="h-12" onClick={retryOthers}>{t('Tentar de novo')}</Button>
          </div>
        ) : choices.length === 0 ? <p className="py-6 text-center">{t('Nenhuma outra prova sem raia neste evento.')}</p> : (
          <ChoiceList
            label={t('Provas')}
            choices={choices.map(({ modalityId, modality }) => ({ value: String(modalityId), label: getModalityLabel(modality) }))}
            value={null}
            onPick={id => { change(current => ({ ...current, races: [...current.races, Number(id)] })); onQuestion(null); }}
          />
        )}
      </div>
    );
  }

  const isApart = (raceId: number) => draft.apart.includes(raceId);
  return (
    <>
      <button
        type="button"
        onClick={() => onQuestion('absent')}
        className="-mx-4 shrink-0 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring sm:mx-0"
      >
        <StartScene venue={venue} hasCourse={false}>
          <SmallCrowd limit={ROW * Math.max(1, 4 - draft.races.length)} people={turn.racers.map(toBib)} />
        </StartScene>
        <span className="mt-2 block px-4 sm:px-0">
          {rich`${<strong>{turn.wave !== null && `${toSentence(describeTurn(text, turn.wave))}, `}{count}</strong>}${absentCount > 0 && bit`, ${absentCount === 1 ? bit`1 faltou` : bit`${absentCount} faltaram`}`}. ${<span className="text-primary underline">{bit`Alguém faltou?`}</span>}`}
        </span>
      </button>
      {draft.races.length > 1 && (
        <div role="group" aria-label={t('Quem larga agora')} className={cn('grid shrink-0 gap-2', races.length === 2 && 'grid-cols-2')}>
          {races.map(({ modality, entrants }, index) => {
            const isOn = !isApart(modality.id);
            return (
              <button
                key={modality.id}
                type="button"
                aria-pressed={isOn}
                // Alguém tem de largar
                disabled={isOn && draft.races.filter(id => !isApart(id)).length === 1}
                onClick={() => change(current => ({ ...current, apart: isOn ? [...current.apart, modality.id] : current.apart.filter(id => id !== modality.id) }))}
                className={cn(
                  'relative flex min-h-12 items-center gap-2 overflow-hidden rounded-lg border-2 px-2 pb-2 pt-0.5 text-left font-semibold leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isOn ? 'border-primary bg-primary/10' : 'border-input bg-white',
                )}
              >
                <span aria-hidden className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded border-2', isOn ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>
                  {isOn && <Check className="h-4 w-4" />}
                </span>
                <span className={cn('min-w-0 flex-1', races.length > 2 && 'flex items-center gap-2')}>
                  <span className="line-clamp-2 flex-1 break-words">{raceNames.get(modality.id)!.name}</span>
                  <span className="shrink-0 text-sm font-medium">{countEntrants(entrants.length, isTeam)}</span>
                </span>
                {/* A mesma faixa do papel de quem é desta prova */}
                <span aria-hidden className={`is-race-${Math.min(index, 3)} absolute inset-x-0 bottom-0 h-1.5`} style={{ background: 'var(--stripe)' }} />
              </button>
            );
          })}
        </div>
      )}
      <InstantButton
        disabled={!finish.isReady}
        onTouch={start}
        className="min-h-36 flex-1 bg-primary text-7xl text-primary-foreground active:brightness-90 disabled:opacity-60 sm:min-h-52"
      >
        {finish.isReady ? t('Largou') : t('Carregando')}
      </InstantButton>
      <div className="flex shrink-0 gap-2">
        <Button variant="ghost" className="h-11 flex-1 whitespace-normal px-1 leading-tight" onClick={() => onQuestion('hour')}>{t('Já largou? Dizer a hora')}</Button>
        {!finish.isFinal && <Button variant="ghost" className="h-11 flex-1 whitespace-normal px-1 leading-tight" onClick={() => onQuestion('other')}>{t('Outra prova larga junto')}</Button>}
      </div>
    </>
  );
}
