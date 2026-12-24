import { useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FinishTruss } from '@/components/venue/FinishBoard';
import { useBackButton } from '@/hooks/useBackButton';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { hasArrived } from '@/lib/finish';
import type { FinishMode } from '@/lib/finishDraft';
import type { LauncherProps } from '../launchers';
import { LauncherShell } from '../LauncherShell';
import { type ArrivalQuestion, ArrivalStep } from './ArrivalStep';
import { ClosingStep, FinishSummary } from './ClosingStep';
import { FinishClock } from './FinishClock';
import { PaperStep } from './PaperStep';
import { type StartQuestion, StartStep } from './StartStep';
import { useFinish } from './useFinish';
import { bit, t } from '@/i18n/t';

const START_TITLES: Record<NonNullable<StartQuestion>, string> = {
  absent: t('Quem não veio?'), hour: t('A que horas largou?'), other: t('Qual outra prova larga junto?'),
};
const TRUSS_BUTTON = 'h-12 text-white hover:bg-white/15 hover:text-white focus-visible:ring-white';

interface FinishLauncherProps extends LauncherProps {
  mode: FinishMode;
  /** Mostrar esta prova, para conferir */
  onConfirm: (raceId: number) => void;
  onClose: () => void;
}

/** A corrida em que ninguém tem raia: larga, conta as chegadas, diz de quem é cada uma e termina */
export function FinishLauncher({ mode, onConfirm, onClose, ...props }: FinishLauncherProps) {
  const finish = useFinish(props, mode);
  const { draft, racers, venue, modality, isPaper, otherCount } = finish;
  const [startQuestion, setStartQuestion] = useState<StartQuestion>(null);
  const [question, setQuestion] = useState<ArrivalQuestion | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  // O voltar do celular fecha só a pergunta aberta
  useBackButton(!draft.isFinished && (startQuestion || question || isClosing) ? 1 : 0, () => { setStartQuestion(null); setQuestion(null); setIsClosing(false); });

  const isOneName = finish.races.length > 1 && finish.races.every(race => race.modality.nome === modality.nome);
  const title = t`${isOneName ? modality.nome : getModalityLabel(modality)}${finish.isFinal ? bit`, final` : bit``}`;

  if (draft.isFinished) {
    return (
      <LauncherShell title={title} description={t('Chegada terminada')} screen="fim" onClose={onClose}>
        <FinishSummary finish={finish} onConfirm={onConfirm} onReopen={() => setIsClosing(false)} />
      </LauncherShell>
    );
  }

  const back = <Button variant="ghost" size="icon" className={`${TRUSS_BUTTON} w-12`} aria-label={t('Voltar para a chegada')} onClick={() => setIsClosing(false)}><ArrowLeft className="h-6 w-6" /></Button>;
  const expected = racers.filter(racer => hasArrived(draft, racer) || (!racer.isOut && !draft.absent.includes(racer.key)));
  const arrivedCount = draft.arrivals.filter(({ owner, isIgnored }) => !owner && !isIgnored).length + racers.filter(racer => hasArrived(draft, racer)).length;
  const count = finish.isReady ? t`${arrivedCount} de ${expected.length} chegaram` : t('Carregando os nomes...');

  if (isPaper) {
    return (
      <LauncherShell
        title={title}
        description={isClosing ? t('Fim da folha') : t('Passar do papel')}
        screen={isClosing ? 'terminar' : 'papel'}
        size={!isClosing && draft.starts.length > 0 ? 'xl' : 'md'}
        header={isClosing ? <div className="flex items-center gap-1"><Button variant="ghost" size="icon" className="h-12 w-12" aria-label={t('Voltar para a folha')} onClick={() => setIsClosing(false)}><ArrowLeft className="h-6 w-6" /></Button><p className="font-semibold">{t('Fim da folha')}</p></div> : undefined}
        onClose={onClose}
      >
        {isClosing ? <ClosingStep finish={finish} /> : <PaperStep finish={finish} onClosing={() => setIsClosing(true)} />}
      </LauncherShell>
    );
  }
  if (!draft.start) {
    const tip = venue === 'track' ? t('Toque só na última volta de cada pessoa.')
      : finish.usesNames ? t('Toque no nome quando cruzar a linha.') : t('Digite o número enquanto a pessoa está no funil.');
    return (
      <LauncherShell
        title={title}
        description={startQuestion ? title : otherCount > 0 ? t`Outro juiz já marcou ${otherCount} ${otherCount === 1 ? bit`chegada` : bit`chegadas`}. Só um celular marca a chegada.` : tip}
        screen={startQuestion ?? 'largada'}
        header={startQuestion ? (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-12 w-12 shrink-0" aria-label={t('Voltar para a largada')} onClick={() => setStartQuestion(null)}><ArrowLeft className="h-6 w-6" /></Button>
            <p className="font-display text-2xl font-bold leading-tight">{START_TITLES[startQuestion]}</p>
          </div>
        ) : undefined}
        onClose={onClose}
      >
        <StartStep finish={finish} question={startQuestion} onQuestion={setStartQuestion} />
      </LauncherShell>
    );
  }
  return (
    <LauncherShell
      title={title}
      description={count}
      screen={isClosing ? 'terminar' : question ? `pergunta:${question.kind}` : 'chegada'}
      header={(
        <FinishTruss
          start={isClosing ? back : <Button variant="ghost" size="icon" className={`${TRUSS_BUTTON} w-12`} aria-label={t('Fechar. O relógio continua')} onClick={onClose}><X className="h-6 w-6" /></Button>}
          clock={<FinishClock read={finish.readTurnClock} />}
          count={count}
          end={!isClosing && <Button variant="ghost" className={`${TRUSS_BUTTON} px-2 text-base font-bold underline`} onClick={() => { setQuestion(null); setIsClosing(true); }}>{t('Terminar')}</Button>}
        />
      )}
    >
      {isClosing ? <ClosingStep finish={finish} /> : <ArrivalStep finish={finish} question={question} onQuestion={setQuestion} />}
    </LauncherShell>
  );
}
