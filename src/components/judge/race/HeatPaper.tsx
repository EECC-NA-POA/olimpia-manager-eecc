import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { useBackButton } from '@/hooks/useBackButton';
import type { Race } from '@/hooks/useRace';
import { toSentence } from '@/lib/planText';
import type { Mark, RacePerson } from '@/lib/race';
import { readPaperDecimals, writePaperDecimals } from '@/lib/heatDraft';
import { LastSaved } from '../LastSaved';
import { LauncherShell, SCROLL_AREA } from '../LauncherShell';
import { PersonPicker } from '../PersonPicker';
import { WhoRan } from '../WhoRan';
import { describeUnmade } from './describeUnmade';
import { HeatBoard } from './HeatBoard';
import { HeatSaved } from './HeatSaved';
import { TimeEntry } from './TimeEntry';
import { bit, rich, t } from '@/i18n/t';

const DECIMALS = [
  { value: '1', label: '12,4', hint: t('Um número depois da vírgula') },
  { value: '2', label: '12,34', hint: t('Dois números depois da vírgula') },
];

interface HeatPaperProps {
  race: Race;
  heat: number;
  people: RacePerson[];
  lane: number | null;
  nextHeat: number | null;
  onNext: () => void;
  onConfirm: () => void;
  onClose: () => void;
}

/** Passar a folha a limpo: uma pessoa por vez, na ordem das raias, e cada uma já fica guardada */
export function HeatPaper({ race, heat, people, lane, nextHeat, onNext, onConfirm, onClose }: HeatPaperProps) {
  const [decimals, setDecimals] = useState(() => readPaperDecimals(race.judgeId, race.modality.id) ?? (race.place === 'pool' ? 2 : null));
  const [question, setQuestion] = useState<'person' | 'reason' | 'decimals' | 'ran' | null>(null);
  /** O tempo digitado, enquanto a tela pergunta quem correu pela equipe */
  const [typed, setTyped] = useState<Mark | null>(null);
  const [last, setLast] = useState<RacePerson | null>(null);
  const [isDone, setIsDone] = useState(false);

  const getScore = (id: string) => race.runners.find(runner => runner.id === id && runner.heat === heat)?.score;
  const unmade = people.filter(({ id }) => !race.canSave(id)).map(({ id }) => race.getName(id));
  /** Quem vem depois na folha e ainda não tem resultado */
  const findNext = (after: RacePerson | null): RacePerson | null => {
    const waiting = people.filter(({ id }) => id !== after?.id && race.canSave(id) && !getScore(id));
    const lastIndex = people.findIndex(({ id }) => id === after?.id);
    return waiting.find(person => people.indexOf(person) > lastIndex) ?? waiting[0] ?? null;
  };
  // Escolhida só ao salvar: a releitura das notas não pode trocar a pessoa no meio da digitação
  const [current, setCurrent] = useState(() => findNext(null));
  /** Sem montagem não se sabe quem falta: a folha acaba quando o juiz diz */
  const [isListed] = useState(current !== null);
  const heatName = race.describeHeat(heat);
  const lastScore = last && getScore(last.id);
  const otherHeat = current && race.describeOtherHeat(current.id, heat);
  const others = race.runners.flatMap(({ id, score }) => {
    const mark = score && id !== current?.id ? race.readMark(score) : null;
    return mark && 'ms' in mark ? [mark.ms] : [];
  });

  const save = (mark: Mark, ran?: string[]) => {
    if ('ms' in mark && !ran && !race.getRan(current.id, heat)) {
      setTyped(mark);
      setQuestion('ran');
      return;
    }
    race.save(heat, [{ ...current, mark, ran }]);
    setLast(current);
    setCurrent(findNext(current));
    setQuestion(null);
  };

  const isAsking = question ?? (decimals === null ? 'decimals' : !current && !isListed ? 'person' : null);
  const isSaved = isDone || (!current && isListed && question === null);
  const title = isSaved ? t`${toSentence(heatName)} guardada`
    : isAsking === 'decimals' ? t('Como estão os tempos na folha?')
    : isAsking === 'person' ? (isListed ? t('De quem é este tempo?') : t('De quem é a próxima linha?'))
    : isAsking === 'reason' ? t`O que houve com ${race.getCall(current.id)}?`
    : isAsking === 'ran' ? t`Quem competiu pela ${race.getName(current.id)}?`
    : t`${current.lane === null ? bit`` : bit`Raia ${current.lane}: `}${race.getName(current.id)}`;
  const context = `${toSentence(heatName)}, ${race.title}`;

  const pickPerson = (id: string) => {
    setCurrent(people.find(person => person.id === id) ?? { id, lane: null });
    setQuestion(null);
  };
  const back = () => setQuestion(null);
  const backButton = <Button variant="outline" className="h-14 shrink-0 text-base" onClick={back}>{t('Voltar')}</Button>;
  useBackButton(question ? 1 : 0, back);

  return (
    <LauncherShell
      title={context}
      description={t('Passar os tempos da folha')}
      screen={isSaved ? 'guardada' : isAsking ?? 'tempo'}
      size={isSaved || isAsking ? 'md' : 'xl'}
      onClose={onClose}
      header={(
        <div aria-live="polite">
          <p className="truncate text-sm">{context}</p>
          <p className="line-clamp-2 font-display text-3xl font-bold leading-none max-[340px]:text-2xl max-[340px]:leading-none">{title}</p>
        </div>
      )}
    >
      {isSaved ? (
        <HeatSaved race={race} note={unmade.length > 0 ? t`${describeUnmade(unmade)} Depois disso, passe o tempo.` : undefined} next={nextHeat === null ? undefined : race.describeNext(nextHeat)} onNext={onNext} onConfirm={onConfirm} onClose={onClose} />
      ) : isAsking === 'decimals' ? (
        <div className="py-2">
          <ChoiceList label={t('Casas depois da vírgula')} choices={DECIMALS} value={decimals && String(decimals)} onPick={value => {
            setDecimals(Number(value));
            writePaperDecimals(race.judgeId, race.modality.id, Number(value));
            setQuestion(null);
          }} />
        </div>
      ) : isAsking === 'person' ? (
        <>
          <div className={SCROLL_AREA}>
            <PersonPicker
              key={last?.id}
              people={race.listPeople(people.flatMap(({ id }) => getScore(id) ? [id] : [])).sort((a, b) => Number(people.some(({ id }) => id === b.id)) - Number(people.some(({ id }) => id === a.id)))}
              onPick={pickPerson}
            />
          </div>
          {current ? backButton : last && <Button className="h-14 shrink-0 text-lg font-bold" onClick={() => setIsDone(true)}>{t('Terminei a folha')}</Button>}
        </>
      ) : isAsking === 'ran' ? (
        <WhoRan members={race.getEntrant(current.id)?.members ?? []} size={race.teamSize} onSave={ran => save(typed!, ran)} onBack={() => setQuestion(null)} />
      ) : isAsking === 'reason' ? (
        <>
          <div className={SCROLL_AREA}>
            <ChoiceList label={t('O que houve')} choices={race.situations} value={null} onPick={situation => save({ situation })} />
          </div>
          {backButton}
        </>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="hidden lg:block">
            <HeatBoard race={race} label={toSentence(heatName)} people={people} lane={lane} getPiece={({ id, lane: own }) => {
              const score = getScore(id);
              const mark = score && race.readMark(score);
              const onPick = () => setCurrent({ id, lane: own });
              if (id === current.id) return { onPick, tone: 'you', result: undefined };
              return mark && 'ms' in mark ? { onPick, result: race.describeMark(mark).replace(' s', '') } : { onPick, ...(mark && { tone: 'muted', detail: race.describeMark(mark) }) };
            }} />
          </div>
          <div className="flex min-h-0 flex-col gap-2">
            {/* Da mesma altura com e sem marca: o teclado não pode mudar de lugar */}
            <div className="min-h-12 shrink-0">
              {otherHeat ? (
                <p className="flex min-h-12 items-center rounded-lg bg-amber-50 px-3 text-sm text-amber-900">{t`${otherHeat}. Confira o nome.`}</p>
              ) : last && lastScore ? (
                <LastSaved
                  name={race.getName(last.id)}
                  text={race.describeScore(lastScore)}
                  undoLabel={t('Corrigir')}
                  onUndo={() => setCurrent(last)}
                />
              ) : (
                <p className="flex min-h-12 items-center rounded-lg bg-muted px-3 text-sm">{t('Cada tempo salvo já fica guardado.')}</p>
              )}
            </div>
            <TimeEntry key={current.id} name={race.getCall(current.id)} decimals={decimals!} others={others} onSave={save} />
            <div className="grid shrink-0 grid-cols-2 gap-2">
              <Button variant="outline" className="h-14 whitespace-normal text-base leading-tight" onClick={() => setQuestion('person')}>{t`Outra ${race.noun}`}</Button>
              <Button variant="outline" className="h-14 whitespace-normal text-base leading-tight" onClick={() => setQuestion('reason')}>{t('Não teve tempo')}</Button>
            </div>
            <Button variant="ghost" className="shrink-0 text-sm font-normal" onClick={() => setQuestion('decimals')}>
              {rich`Na folha está ${decimals === 1 ? bit`12,4` : bit`12,34`}. ${<span className="ml-1 font-semibold text-primary underline">{bit`Mudar`}</span>}`}
            </Button>
          </div>
        </div>
      )}
    </LauncherShell>
  );
}
