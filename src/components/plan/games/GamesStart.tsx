import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Shuffle } from 'lucide-react';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { paint } from '@/components/venue/Piece';
import type { Entrant } from '@/hooks/useEntrants';
import { type DrawChoice, getMaxCourts, listDraws } from '@/lib/games';
import { countEntrants, countNoun } from '@/lib/planText';
import type { GameRules } from '@/lib/sports';
import { askCourts, CourtsPicker } from './CourtsPicker';
import { DrawArt } from './DrawArt';
import { describeDraw, getGameNoun } from './words';

interface GamesStartProps {
  rules: GameRules;
  entrants: Entrant[];
  getColor: (id: string) => number;
  /** O que vale hoje, para quem sorteia de novo */
  current?: DrawChoice;
  onDraw: (choice: DrawChoice) => void;
  onCancel?: () => void;
}

/** Antes dos jogos, duas perguntas já respondidas com o mais comum: quantas quadras e como se enfrentam */
export function GamesStart({ rules, entrants, getColor, current, onDraw, onCancel }: GamesStartProps) {
  const { place, courts: usual } = rules.sport;
  const count = entrants.length;
  const isTeam = entrants.some(({ members }) => members);
  const max = getMaxCourts(rules, count);
  const [courts, setCourts] = useState(Math.min(current?.courts ?? usual, max));
  const [groupCount, setGroupCount] = useState(current?.groupCount);
  const [step, setStep] = useState<'courts' | 'draw'>(max > 1 ? 'courts' : 'draw');
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  const draws = useMemo(() => listDraws(rules, count, courts), [rules, count, courts]);
  const colors = useMemo(() => [...entrants].sort((a, b) => a.branchName.localeCompare(b.branchName, 'pt-BR')).map(({ id }) => paint(getColor(id))['--front']), [entrants, getColor]);

  if (count < 2) return <p className="mx-auto max-w-xl rounded-lg bg-muted p-4">Só há {countEntrants(count, isTeam)} nesta prova. Para sortear, faltam os adversários.</p>;

  const draw = draws.find(option => option.groupCount === groupCount) ?? draws[0];
  const noun = getGameNoun(rules);
  const cancel = onCancel && <Button variant="ghost" className="w-full" onClick={onCancel}>Deixar {noun.isMasculine ? 'os' : 'as'} {noun.many} como estão</Button>;
  if (step === 'courts') {
    return (
      <section className="mx-auto max-w-xl space-y-4 lg:max-w-none" aria-labelledby="games-question">
        <h2 id="games-question" className="font-display text-[28px] font-bold leading-8">{askCourts(rules)}</h2>
        <CourtsPicker rules={rules} count={count} courts={courts} onChange={setCourts} className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-10 lg:space-y-0">
          <p className="text-center text-lg leading-6" aria-live="polite">
            <strong className="block font-display text-2xl">{countEntrants(count, isTeam)}</strong>
            {countNoun(draw.games, noun)}{courts > 1 && `, até ${draw.mostPerCourt} por ${place.one}`}
          </p>
          {cancel}
          <ActionBar>
            <Button size="lg" className="w-full text-base" onClick={() => setStep('draw')}>Continuar<ArrowRight className="ml-2 h-5 w-5" /></Button>
          </ActionBar>
        </CourtsPicker>
      </section>
    );
  }
  return (
    <section className="mx-auto grid max-w-xl gap-4 lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-10" aria-labelledby="games-question">
      <div className="space-y-4">
        <h2 id="games-question" className="font-display text-[28px] font-bold leading-8">Como vai ser a disputa?</h2>
        <div key={draw.groupCount} className="games-figure"><DrawArt groupCount={draw.groupCount} colors={colors} /></div>
      </div>
      <div className="space-y-4">
        <ChoiceList
          label="Como vai ser a disputa"
          isSelection
          choices={draws.map(option => ({ value: String(option.groupCount), ...describeDraw(rules, option, courts) }))}
          value={String(draw.groupCount)}
          onPick={value => setGroupCount(Number(value))}
        />
        {max > 1 && (
          <Button variant="ghost" className="w-full" onClick={() => setStep('courts')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {countNoun(courts, place)}: mudar
          </Button>
        )}
        {cancel}
        <ActionBar>
          <Button size="lg" className="w-full text-base" onClick={() => onDraw({ groupCount: draw.groupCount, courts })}>
            <Shuffle className="mr-2 h-5 w-5" />
            Sortear {countNoun(draw.games, noun)}
          </Button>
        </ActionBar>
      </div>
    </section>
  );
}
