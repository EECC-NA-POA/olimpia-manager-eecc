import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Shuffle } from 'lucide-react';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { paint } from '@/components/venue/Piece';
import type { Entrant } from '@/hooks/useEntrants';
import { type DrawChoice, getMaxCourts, getRestfulCourts, listDraws } from '@/lib/games';
import { countEntrants, countNoun, getGameNoun } from '@/lib/planText';
import type { GameRules } from '@/lib/sports';
import { askCourts, CourtsPicker } from './CourtsPicker';
import { DrawArt } from './DrawArt';
import { describeDraw } from './words';
import { bit, t } from '@/i18n/t';

interface GamesStartProps {
  rules: GameRules;
  entrants: Entrant[];
  getColor: (id: string) => number;
  isWoman?: boolean;
  /** O que vale hoje, para quem sorteia de novo */
  current?: DrawChoice;
  onDraw: (choice: DrawChoice) => void;
  onCancel?: () => void;
}

/** Antes dos jogos, duas perguntas já respondidas com o mais comum: quantas quadras e como se enfrentam */
export function GamesStart({ rules, entrants, getColor, isWoman, current, onDraw, onCancel }: GamesStartProps) {
  const { place, courts: usual } = rules.sport;
  const count = entrants.length;
  const isTeam = entrants.some(({ members }) => members);
  const max = getMaxCourts(rules, count);
  // A sugestão não abre já com o aviso de que falta descanso
  const [courts, setCourts] = useState(current ? Math.min(current.courts, max) : Math.min(usual, getRestfulCourts(rules, count)));
  const [groupCount, setGroupCount] = useState(current?.groupCount);
  const [step, setStep] = useState<'courts' | 'draw'>(max > 1 ? 'courts' : 'draw');
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Cada pergunta começa do alto, também para quem usa teclado ou leitor de tela
  useEffect(() => { titleRef.current?.focus(); window.scrollTo(0, 0); }, [step]);
  const draws = useMemo(() => listDraws(rules, count, courts), [rules, count, courts]);
  const colors = useMemo(() => [...entrants].sort((a, b) => a.branchName.localeCompare(b.branchName, 'pt-BR')).map(({ id }) => paint(getColor(id))['--front']), [entrants, getColor]);

  if (count < 2) return <p className="mx-auto max-w-xl rounded-lg bg-muted p-4">{t`Só há ${countEntrants(count, isTeam)} nesta prova. Para sortear, faltam os adversários.`}</p>;

  const draw = draws.find(option => option.groupCount === groupCount) ?? draws[0];
  const noun = getGameNoun(rules);
  const cancel = onCancel && <Button variant="ghost" className="px-3" onClick={onCancel}>{t('Deixar como está')}</Button>;
  const title = (text: string) => <h2 ref={titleRef} tabIndex={-1} id="games-question" className="font-display text-[28px] font-bold leading-8 outline-none">{text}</h2>;
  if (step === 'courts') {
    return (
      <section className="mx-auto max-w-xl space-y-4 lg:max-w-none" aria-labelledby="games-question">
        {cancel && <div className="-mx-3 -mb-2 flex justify-end">{cancel}</div>}
        {title(askCourts(rules))}
        <CourtsPicker rules={rules} count={count} isTeam={isTeam} courts={courts} isWoman={isWoman} onChange={setCourts} className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-10 lg:space-y-0">
          <p className="text-center text-lg leading-6" aria-live="polite">
            <strong className="block font-display text-2xl">{countEntrants(count, isTeam)}</strong>
            {t`${countNoun(draw.games, noun)}${courts > 1 && bit`, até ${draw.mostPerCourt} por ${place.one}`}`}
          </p>
          <ActionBar>
            <Button size="lg" className="w-full text-base" onClick={() => setStep('draw')}>{t('Continuar')}<ArrowRight className="ml-2 h-5 w-5" /></Button>
          </ActionBar>
        </CourtsPicker>
      </section>
    );
  }
  return (
    <section className="games-start mx-auto max-w-xl gap-4 lg:grid lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-x-10" aria-labelledby="games-question">
      {(max > 1 || cancel) && (
        <div className="-mx-3 -mb-2 flex justify-between lg:col-span-2">
          {max > 1 && (
            <Button variant="ghost" className="px-3" onClick={() => setStep('courts')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t`${countNoun(courts, place)}: mudar`}
            </Button>
          )}
          {cancel}
        </div>
      )}
      <div className="max-lg:contents lg:space-y-4">
        {title(t('Como vai ser a disputa?'))}
        <div key={draw.groupCount} className="games-figure"><DrawArt groupCount={draw.groupCount} colors={colors} /></div>
      </div>
      <div className="max-lg:contents lg:space-y-4">
        <ChoiceList
          label={t('Como vai ser a disputa')}
          isSelection
          choices={draws.map(option => ({ value: String(option.groupCount), ...describeDraw(rules, option, courts, isTeam) }))}
          value={String(draw.groupCount)}
          onPick={value => setGroupCount(Number(value))}
        />
        <ActionBar>
          <Button size="lg" className="w-full text-base" onClick={() => onDraw({ groupCount: draw.groupCount, courts })}>
            <Shuffle className="mr-2 h-5 w-5" />
            {t`Sortear ${countNoun(draw.games, noun)}`}
          </Button>
        </ActionBar>
      </div>
    </section>
  );
}
