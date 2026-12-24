import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { type Choice, ChoiceList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SeriesTable } from '@/components/venue/SeriesTable';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useBackButton } from '@/hooks/useBackButton';
import type { ScoreChanges } from '@/lib/api/scores';
import { DISQUALIFIED, MISSED, PASS, SITUATION_KEY } from '@/lib/scoring';
import { getSeriesChanges, type Shooter } from '@/lib/targetLaunch';
import { formatPoints, getShotKeys, getTargetWords, isBowling } from '@/lib/targets';
import { LauncherScreen } from '../LauncherShell';
import { QueueNotice } from '../QueueNotice';
import { LaunchHeader } from './LaunchHeader';
import { keepSum, readEntry, readSum, type Spot, undoEntry, writeShots, writeSum } from './roundEntry';
import { ShotPad } from './ShotPad';
import { SumPad } from './SumPad';
import { Sums, TargetStage } from './TargetStage';
import type { TargetLaunch } from './useTargetLaunch';
import { bit, t, tSaved } from '@/i18n/t';

type Option = 'skip' | 'missed' | 'disqualify' | 'return';

interface PersonPaperProps {
  launch: TargetLaunch;
  shooter: Shooter;
  spot: Spot;
  title: string;
  detail: string;
  /** As outras pessoas da mesma folha */
  letters?: ReactNode;
  /** Está igual ao papel: chama a próxima pessoa */
  onDone: () => void;
}

interface Step { round: number; shots: string[]; saved: ScoreChanges }

/** Uma pessoa inteira por vez, como está na folha */
export function PersonPaper({ launch, shooter, spot, title, detail, letters, onDone }: PersonPaperProps) {
  const { rules, rounds, calculation, save, clearSituation } = launch;
  const words = getTargetWords(rules.venue, rules.shots);
  const keys = getShotKeys(rules);
  const findMissing = (after = 0, doneRound?: number) =>
    [...shooter.series.keys()].map(index => (index + after) % rounds + 1).find(round => round !== doneRound && !readEntry(launch, shooter, round).isDone);
  const [round, setRound] = useState(() => shooter.situation ? 1 : findMissing() ?? null);
  const [onlySums, setOnlySums] = useState(() => shooter.series.some(series => series && !series.shots && !series.isSkipped));
  const [steps, setSteps] = useState<Step[]>([]);
  const [isAsking, setIsAsking] = useState(false);
  const [hint, setHint] = useState<string[]>([]);
  const [isWrong, setIsWrong] = useState(false);
  usePauseRefresh();
  // Com tudo passado, quem abriu uma série para corrigir volta para a folha inteira
  useBackButton(round !== null && !shooter.situation && !findMissing() ? 1 : 0, () => setRound(null));

  const canToggle = !!keys && !isBowling(rules);
  const usesSums = !keys || (canToggle && onlySums);
  const move = (doneRound: number) => setRound(findMissing(doneRound, doneRound) ?? null);

  const tabs = (
    <div className="range-rounds" role="group" aria-label={words.round.many}>
      {shooter.series.map((series, index) => {
        const entry = readEntry(launch, shooter, index + 1);
        const text = series?.isSkipped ? t('não') : entry.isDone || entry.shots.length > 0 ? formatPoints(entry.sum) : '';
        return (
          <button key={index} type="button" aria-pressed={round === index + 1} aria-label={t`${index + 1}ª ${words.round.one}${text === '' ? bit`` : bit`, ${text}`}`} onClick={() => setRound(index + 1)}>
            <span>{t`${index + 1}ª`}</span><b>{text}</b>
          </button>
        );
      })}
    </div>
  );
  const name = (sums?: { sum: number; total: number }) => (
    <div className="range-name" aria-live="polite">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 break-words text-xl font-bold leading-6">{shooter.name}</p>
        <p className="truncate text-sm text-gray-700">
          {shooter.situation ? t`${tSaved(shooter.situation)}. Se lançar, volta a valer.` : [shooter.number && t`Nº ${shooter.number}`, shooter.branchName].filter(Boolean).join(', ')}
        </p>
      </div>
      {sums && <Sums sum={usesSums ? null : sums.sum} total={sums.total} className={`lg:!hidden ${usesSums ? '' : 'is-small'}`} />}
    </div>
  );

  if (round === null) {
    return (
      <LauncherScreen title={title} description={t('É o que está no papel?')} screen={`igual:${shooter.id}`} header={<LaunchHeader launch={launch} title={title} detail={detail || t('Do papel')} />}>
        {letters}
        <QueueNotice onlyProblems />
        {name()}
        <div className="range-paper">
          <SeriesTable rules={rules} calculation={calculation} values={shooter.values} onPick={next => { setIsWrong(false); setRound(next); }} />
          {/* Dez rodadas não cabem em celular baixo nem em notebook: a folha rola, e a resposta fica sempre à mão */}
          <div className="sticky -bottom-4 -mb-4 mt-auto space-y-3 bg-background pb-4 pt-2 sm:-bottom-6 sm:-mb-6 sm:pb-6">
            <p className="text-center text-lg font-bold" role="status">{isWrong ? t`Toque na ${words.round.one} errada.` : t('É o que está no papel?')}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" variant="outline" className="h-14 border-2 text-lg" aria-pressed={isWrong} onClick={() => setIsWrong(true)}>{t('Não é')}</Button>
              <Button size="lg" className="h-14 text-lg" autoFocus onClick={onDone}>{t('É igual')}</Button>
            </div>
          </div>
        </div>
      </LauncherScreen>
    );
  }

  const entry = readEntry(launch, shooter, round);
  const type = (shots: string[]) => {
    const { isOver, saved } = writeShots(launch, shooter, spot, round, shots);
    setSteps([...steps, { round, shots: entry.shots, saved }]);
    if (isOver) move(round);
  };
  const typeSum = (sum: number) => {
    setSteps([...steps, { round, shots: entry.shots, saved: writeSum(launch, shooter, spot, round, sum) }]);
    move(round);
  };
  const undo = () => {
    const step = steps.at(-1);
    if (!step) return;
    undoEntry(launch, shooter, spot, step.round, step);
    setSteps(steps.slice(0, -1));
    setRound(step.round);
  };
  const mark = (changes: ScoreChanges) => {
    setSteps([...steps, { round, shots: entry.shots, saved: save(shooter, spot, changes) }]);
    setIsAsking(false);
  };
  const hasSeries = shooter.series.some(Boolean);
  const options: Choice<Option>[] = [
    { value: 'skip', label: t`Não ${words.did} esta ${words.round.one}`, hint: t`Só a ${round}ª fica sem pontos` },
    ...(shooter.situation ? [{ value: 'return' as const, label: t('Voltar a valer'), hint: t`Está como: ${tSaved(shooter.situation)}` }] : [
      ...(hasSeries ? [] : [{ value: 'missed' as const, label: tSaved(MISSED), hint: t('Fica sem resultado, e não com zero') }]),
      { value: 'disqualify' as const, label: tSaved(DISQUALIFIED), hint: t('Fica sem resultado') },
    ]),
  ];
  const pickOption = (option: Option) => {
    if (option === 'return') return mark(clearSituation);
    if (option === 'skip') { mark({ ...clearSituation, ...getSeriesChanges(rules, calculation.parts, shooter.values, round, PASS) }); return move(round); }
    mark({ [SITUATION_KEY]: { value: 0, text: option === 'missed' ? MISSED : DISQUALIFIED } });
    onDone();
  };

  return (
    // De uma série para outra é a mesma tela: quem passa o papel digita sem parar
    <LauncherScreen title={title} description={t`${shooter.name}, ${round}ª ${words.round.one}`} screen={`papel:${shooter.id}`} header={<LaunchHeader launch={launch} title={title} detail={detail || t('Do papel')} />}>
      {letters}
      {name(entry)}
      <div className="range-paper">
        {/* No computador a folha inteira fica ao lado das teclas, e se enche enquanto o juiz digita */}
        <div className="range-paper-sheet"><SeriesTable rules={rules} calculation={calculation} values={entry.values} current={round} onPick={setRound} /></div>
        <div className="range-paper-pad">
          {tabs}
          {usesSums ? <div className="mt-auto" /> : <TargetStage rules={rules} shots={entry.shots} sum={entry.sum} total={entry.total} onHint={setHint} />}
          {usesSums
            ? <SumPad max={rules.max} saved={entry.saved?.sum ?? null} digits={readSum(launch, shooter, round)} onChange={digits => keepSum(launch, shooter, round, digits)} isPaused={isAsking} onSave={typeSum} />
            : <ShotPad key={round} rules={rules} round={round} shots={entry.shots} isDone={entry.isDone} hint={hint} isPaused={isAsking} onShot={type} onUndo={undo} />}
          <div className={canToggle ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 gap-2'}>
            <Button type="button" variant="outline" className="h-12 px-0.5" disabled={steps.length === 0} onClick={undo}>{t('Desfazer')}</Button>
            {canToggle && <Button type="button" variant="outline" className="h-12 whitespace-normal px-0.5 leading-tight" onClick={() => setOnlySums(!onlySums)}>{usesSums ? t`Cada ${words.shot.one}` : t('Só as somas')}</Button>}
            <Button type="button" variant="outline" className="h-12 px-1" onClick={() => setIsAsking(true)}>{t('Mais')}</Button>
          </div>
        </div>
      </div>
      {isAsking && (
        <Dialog open onOpenChange={open => { if (!open) setIsAsking(false); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="break-words">{shooter.name}</DialogTitle>
              <DialogDescription>{t`${round}ª ${words.round.one}`}</DialogDescription>
            </DialogHeader>
            <ChoiceList label={t('Opções')} choices={options} value={null} onPick={pickOption} />
          </DialogContent>
        </Dialog>
      )}
    </LauncherScreen>
  );
}
