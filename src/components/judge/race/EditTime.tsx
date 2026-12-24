import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useBackButton } from '@/hooks/useBackButton';
import type { Race, RaceResult } from '@/hooks/useRace';
import { readPaperDecimals } from '@/lib/heatDraft';
import { toSentence } from '@/lib/planText';
import type { Mark, RacePerson } from '@/lib/race';
import { LauncherShell, SCROLL_AREA } from '../LauncherShell';
import { PersonPicker } from '../PersonPicker';
import { RefusalActions } from '../RefusalActions';
import { useQueueAction } from '../useQueueAction';
import { WhoRan } from '../WhoRan';
import { TimeEntry } from './TimeEntry';
import { bit, rich, t } from '@/i18n/t';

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
  const { isSending, run } = useQueueAction();
  /** O que está sendo apagado: a tela já não o tem, e a pergunta continua até terminar */
  const [removed, setRemoved] = useState<Mark | null>(null);

  const getScore = (id: string) => race.runners.find(runner => runner.id === id && runner.heat === heat)?.score;
  const getMark = (id: string) => { const score = getScore(id); return score ? race.readMark(score) : null; };
  const score = getScore(person.id);
  const mark = getMark(person.id);
  const isOwn = score?.judgeId === race.judgeId;
  const refusal = race.getRefusal(person.id);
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

  const title = asked ? t`Quem competiu pela ${race.getName(asked.id)}?` : question === 'reason' ? t`O que houve com ${call}?`
    : question === 'owner' || question === 'outsider' ? t`De quem é este tempo? ${race.describeMark(mark!)}`
    : t`${person.lane === null ? bit`` : bit`Raia ${person.lane}: `}${name}`;
  const context = `${toSentence(race.describeHeat(heat))}, ${race.title}`;
  const back = () => { setQuestion(null); setOwner(null); };
  const backButton = <Button variant="outline" className="h-14 shrink-0 text-base" onClick={back}>{t('Voltar')}</Button>;
  // A pergunta de apagar já cuida do voltar do celular
  useBackButton(asked || (question && question !== 'delete') ? 1 : 0, asked ? () => setAsked(null) : back);

  return (
    <LauncherShell
      title={context}
      description={t`Tempo de ${name}`}
      screen={asked ? `correu:${asked.id}` : question && question !== 'delete' ? question : 'tempo'}
      onClose={onClose}
      header={(
        <div aria-live="polite">
          <p className="truncate text-sm">{context}</p>
          <p className="line-clamp-2 font-display text-3xl font-bold leading-none max-[340px]:text-2xl max-[340px]:leading-none">{title}</p>
          {!question && !asked && mark && <p className="mt-1">{rich`Agora: ${<strong>{race.describeMark(mark)}</strong>}`}</p>}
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
              label={t('O que houve')}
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
              label={t('De quem é este tempo')}
              value={null}
              choices={[
                ...people.filter(({ id }) => id !== person.id && race.canSave(id)).map(({ id, lane }) => {
                  const otherMark = getMark(id);
                  const text = otherMark ? t`troca com ${race.describeMark(otherMark)}` : t('ainda sem tempo');
                  return { value: id, label: race.getName(id), hint: toSentence(lane === null ? text : t`raia ${lane}, ${text}`) };
                }),
                { value: OUTSIDER, label: t('De quem não era desta bateria') },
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
              <p>{refusal.type === 'refused' && <strong>{t('O sistema não aceitou esta marca.')} </strong>}{refusal.text}</p>
              <RefusalActions ids={refusal.ids} type={refusal.type} onDone={onClose} />
            </div>
          )}
          <TimeEntry
            name={call}
            decimals={decimals}
            others={times.filter(({ id }) => id !== person.id).map(({ ms }) => ms)}
            isPaused={question === 'delete'}
            onSave={time => save([{ ...person, mark: time }])}
          />
          <Button variant="outline" className="h-14 shrink-0 text-base" onClick={() => setQuestion('reason')}>{t('O que houve')}</Button>
          {mark && 'ms' in mark && (
            <Button variant="outline" className="h-auto min-h-14 shrink-0 whitespace-normal text-base" onClick={() => setQuestion('owner')}>{t`Este tempo é de outra ${race.noun}`}</Button>
          )}
          {isOwn && (
            <Button variant="ghost" className="h-12 shrink-0 text-base text-destructive" onClick={() => setQuestion('delete')}>
              <Trash2 className="mr-2 h-4 w-4" />
              {t`Apagar este ${mark && 'ms' in mark ? bit`tempo` : bit`resultado`}`}
            </Button>
          )}
        </div>
      )}
      {question === 'delete' && (removed ?? mark) && (
        <ConfirmDialog
          title={t`Apagar o resultado de ${call}?`}
          description={t`${race.describeMark(removed ?? mark!)} sai da bateria, e o atleta deixa de ver.`}
          confirmLabel={t('Apagar')}
          destructive
          isSaving={isSending}
          onConfirm={() => {
            setRemoved(mark);
            void run({
              store: () => race.remove(person.id, heat),
              sentText: t`Nota de ${name} apagada`,
              storedText: t`Nota de ${name} apagada neste celular`,
              refusedText: t('A nota ainda não foi apagada'),
              onDone: onClose,
            });
          }}
          onClose={() => setQuestion(null)}
        />
      )}
    </LauncherShell>
  );
}
