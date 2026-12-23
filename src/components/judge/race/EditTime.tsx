import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useBackButton } from '@/hooks/useBackButton';
import type { Race, RaceResult } from '@/hooks/useRace';
import { useDeleteScore } from '@/hooks/useScoring';
import { readPaperDecimals } from '@/lib/heatDraft';
import { toSentence } from '@/lib/planText';
import type { RacePerson } from '@/lib/race';
import { LauncherShell, SCROLL_AREA } from '../LauncherShell';
import { PersonPicker } from '../PersonPicker';
import { WhoRan } from '../WhoRan';
import { TimeEntry } from './TimeEntry';

const OUTSIDER = 'outsider';

interface EditTimeProps {
  race: Race;
  heat: number | null;
  person: RacePerson;
  /** A bateria toda, para trocar um tempo de dono */
  people: RacePerson[];
  onClose: () => void;
}

/** Uma pessoa já na bateria: digitar ou corrigir o tempo, dizer o que houve, trocar de dono ou apagar */
export function EditTime({ race, heat, person, people, onClose }: EditTimeProps) {
  usePauseRefresh();
  const [question, setQuestion] = useState<'reason' | 'owner' | 'outsider' | 'delete' | null>(null);
  /** Para quem vai o tempo desta pessoa, que por isso fica sem nenhum */
  const [owner, setOwner] = useState<RacePerson | null>(null);
  /** O que falta gravar, enquanto a tela pergunta quem correu por uma equipe */
  const [asked, setAsked] = useState<{ id: string; results: RaceResult[] } | null>(null);
  const name = race.getName(person.id);
  const call = race.getCall(person.id);
  const remove = useDeleteScore(name);

  const getScore = (id: string) => race.runners.find(runner => runner.id === id && runner.heat === heat)?.score;
  const getMark = (id: string) => { const score = getScore(id); return score ? race.readMark(score) : null; };
  const score = getScore(person.id);
  const mark = getMark(person.id);
  const isOwn = score?.judgeId === race.judgeId;
  const refusal = race.getRefusal(person.id);
  const isWaiting = race.isWaiting(person.id);
  const times = people.flatMap(({ id }) => { const saved = getMark(id); return saved && 'ms' in saved ? [{ id, ...saved }] : []; });
  // Bateria que já tem 13,12 se corrige com duas casas, mesmo onde o nosso cronômetro só mostra uma
  const [decimals] = useState(() => Math.max(readPaperDecimals(race.judgeId, race.modality.id) ?? race.decimals, ...times.map(time => time.decimals ?? 0)));

  const save = (results: RaceResult[]) => {
    const crowded = results.find(({ id, mark: next, ran }) => 'ms' in next && !ran && !race.getRan(id, heat));
    if (crowded) return setAsked({ id: crowded.id, results });
    // Salvar o que já está lá tiraria o "Oficial" sem ter mudado nada
    const changed = results.filter(({ id, mark: next }) => { const saved = getMark(id); return !saved || race.describeMark(saved) !== race.describeMark(next); });
    if (changed.length > 0) race.save(heat, changed);
    onClose();
  };
  const giveTo = (id: string) => {
    const other = people.find(({ id: otherId }) => otherId === id) ?? { id, lane: person.lane };
    const otherMark = getMark(id);
    if (otherMark) return save([{ ...other, mark: mark! }, { ...person, mark: otherMark }]);
    setOwner(other);
    setQuestion('reason');
  };

  const title = asked ? `Quem competiu pela ${race.getName(asked.id)}?` : question === 'reason' ? `O que houve com ${call}?`
    : question === 'owner' || question === 'outsider' ? `De quem é este tempo? ${race.describeMark(mark!)}`
    : `${person.lane === null ? '' : `Raia ${person.lane}: `}${name}`;
  const context = `${toSentence(race.describeHeat(heat))}, ${race.title}`;
  const back = () => { setQuestion(null); setOwner(null); };
  const backButton = <Button variant="outline" className="h-14 shrink-0 text-base" onClick={back}>Voltar</Button>;
  // A pergunta de apagar já cuida do voltar do celular
  useBackButton(asked || (question && question !== 'delete') ? 1 : 0, asked ? () => setAsked(null) : back);

  return (
    <LauncherShell
      title={context}
      description={`Tempo de ${name}`}
      screen={asked ? `correu:${asked.id}` : question && question !== 'delete' ? question : 'tempo'}
      onClose={onClose}
      header={(
        <div aria-live="polite">
          <p className="truncate text-sm">{context}</p>
          <p className="line-clamp-2 font-display text-3xl font-bold leading-none max-[340px]:text-2xl max-[340px]:leading-none">{title}</p>
          {!question && !asked && mark && <p className="mt-1">Agora: <strong>{race.describeMark(mark)}</strong></p>}
        </div>
      )}
    >
      {asked ? (
        <WhoRan
          key={asked.id}
          members={race.getEntrant(asked.id)?.members ?? []}
          size={race.teamSize}
          onSave={ran => save(asked.results.map(result => result.id === asked.id ? { ...result, ran } : result))}
          onBack={() => setAsked(null)}
        />
      ) : question === 'reason' ? (
        <>
          <div className={SCROLL_AREA}>
            <ChoiceList
              label="O que houve"
              choices={race.situations}
              value={mark && 'situation' in mark ? mark.situation : null}
              onPick={situation => save([...(owner ? [{ ...owner, mark: mark! }] : []), { ...person, mark: { situation } }])}
            />
          </div>
          {backButton}
        </>
      ) : question === 'owner' ? (
        <>
          <div className={SCROLL_AREA}>
            <ChoiceList
              label="De quem é este tempo"
              value={null}
              choices={[
                ...people.filter(({ id }) => id !== person.id && race.canSave(id)).map(({ id, lane }) => {
                  const otherMark = getMark(id);
                  const text = otherMark ? `troca com ${race.describeMark(otherMark)}` : 'ainda sem tempo';
                  return { value: id, label: race.getName(id), hint: toSentence(lane === null ? text : `raia ${lane}, ${text}`) };
                }),
                { value: OUTSIDER, label: 'De quem não era desta bateria' },
              ]}
              onPick={id => id === OUTSIDER ? setQuestion(OUTSIDER) : giveTo(id)}
            />
          </div>
          {backButton}
        </>
      ) : question === 'outsider' ? (
        <>
          <div className={SCROLL_AREA}>
            <PersonPicker people={race.listPeople(people.map(({ id }) => id)).filter(({ id }) => race.canSave(id))} onPick={giveTo} />
          </div>
          {backButton}
        </>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          {refusal && (
            <div className="shrink-0 space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <p><strong>O sistema não aceitou esta marca.</strong> {refusal}</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" className="h-auto min-h-14 whitespace-normal bg-background" onClick={() => { race.retry(); onClose(); }}>Tentar de novo</Button>
                <Button variant="outline" className="h-auto min-h-14 whitespace-normal bg-background" onClick={() => { race.discard(person.id); onClose(); }}>Descartar</Button>
              </div>
            </div>
          )}
          <TimeEntry
            name={call}
            decimals={decimals}
            others={times.filter(({ id }) => id !== person.id).map(({ ms }) => ms)}
            isPaused={question === 'delete'}
            onSave={time => save([{ ...person, mark: time }])}
          />
          <Button variant="outline" className="h-14 shrink-0 text-base" onClick={() => setQuestion('reason')}>O que houve</Button>
          {mark && 'ms' in mark && (
            <Button variant="outline" className="h-auto min-h-14 shrink-0 whitespace-normal text-base" onClick={() => setQuestion('owner')}>Este tempo é de outra {race.noun}</Button>
          )}
          {isOwn && !isWaiting && (
            <Button variant="ghost" className="h-12 shrink-0 text-base text-destructive" onClick={() => setQuestion('delete')}>
              <Trash2 className="mr-2 h-4 w-4" />
              Apagar este {mark && 'ms' in mark ? 'tempo' : 'resultado'}
            </Button>
          )}
        </div>
      )}
      {question === 'delete' && mark && (
        <ConfirmDialog
          title={`Apagar o resultado de ${call}?`}
          description={`${race.describeMark(mark)} sai da bateria, e o atleta deixa de ver.`}
          confirmLabel="Apagar"
          destructive
          isSaving={remove.isPending}
          onConfirm={() => remove.mutate(
            { eventId: race.eventId, modalityId: race.modality.id, judgeId: race.judgeId, target: { athleteIds: race.getMembers(person.id), teamId: race.isTeam ? Number(person.id) : null, heat } },
            { onSuccess: onClose },
          )}
          onClose={() => setQuestion(null)}
        />
      )}
    </LauncherShell>
  );
}
