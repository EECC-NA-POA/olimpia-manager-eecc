import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import type { Score, ScoreTarget } from '@/lib/api/scores';
import { joinNames } from '@/lib/names';
import { isConfirmed } from '@/lib/scoring';
import { getRulesKind, type TemplateKind } from '@/lib/scoringTemplates';
import { describeScore, hasTwoAnswers, joinScores, readScore } from './readScore';
import { ScoreDetails, ScoreValues } from './ScoreDetails';
import { ScoreDialog } from './ScoreDialog';
import { isSameDraft, type ScoreDraft, toDraft } from './scoreDraft';
import type { ScoringContext } from './ScoringData';
import { ScoreList, type ScoreListEntry } from './ScoreList';

/** Nestes jeitos de ganhar a nota de cada juiz completa a dos outros: dar mais uma é o esperado */
const JOINED: (TemplateKind | null)[] = ['attempts', 'height', 'rounds', 'criteria'];

/** Uma pessoa ou equipe, com o que cada juiz lançou */
export interface ScoredEntry {
  id: string;
  name: string;
  number?: string;
  /** A sede, ou quantos atletas */
  detail: string;
  /** Só nas equipes: os nomes dos atletas */
  members?: string[];
  target: ScoreTarget;
  /** A mais nova de cada juiz */
  all: Score[];
  mine?: Score;
  others: Score[];
  /** As deste juiz, para conferir: uma, ou a de cada atleta da equipe */
  own: Score[];
  /** "Já tem nota: bateria 1" */
  otherHeats: string | null;
  isWaiting: boolean;
  /** Entrou gente na equipe depois da nota */
  isIncomplete?: boolean;
}

interface ScoreSheetsProps extends Pick<ScoringContext, 'modelId' | 'modelFields' | 'fields'> {
  eventId: string;
  judgeId: string;
  modalityId: number;
  /** Bateria ou modalidade, no alto da ficha e da tela de conferir */
  context: string;
  heat: number | null;
  heatLabel: string | null;
  heatKey: string;
  entries: ScoredEntry[];
  canEdit: boolean;
  isTeam?: boolean;
  hasFilters?: boolean;
  waitingCount: number;
  /** Abre outra tela no lugar da ficha. Ela entende o que ainda está na fila. */
  onEdit?: (id: string) => void;
}

/** A lista e a ficha de nota, para pessoas e para equipes */
export function ScoreSheets({
  eventId, judgeId, modalityId, modelId, modelFields, fields, context, heat, heatLabel, heatKey, entries, canEdit, isTeam, hasFilters, waitingCount, onEdit,
}: ScoreSheetsProps) {
  // Na URL, o voltar do celular fecha só a ficha
  const panel = useUrlPanel('nota');
  /** O que foi digitado e não foi salvo. Fechar pelo voltar do celular não perde nada. */
  const [drafts, setDrafts] = useState<Record<string, ScoreDraft>>({});
  /** De quem o juiz já disse que quer dar outra nota */
  const [accepted, setAccepted] = useState<string[]>([]);
  const getKey = (id: string) => `${heat}:${id}`;
  const setDraft = (id: string, draft: ScoreDraft | null) => setDrafts(({ [getKey(id)]: _old, ...rest }) => draft ? { ...rest, [getKey(id)]: draft } : rest);
  const isUnsaved = ({ id, mine }: ScoredEntry) => {
    const draft = drafts[getKey(id)];
    return !!draft && !isSameDraft(fields, draft, toDraft(fields, mine));
  };

  const read = ({ values }: Score) => describeScore(readScore(fields, values, modelFields));
  const needsQuestion = ({ mine, others }: ScoredEntry) => !mine && others.length > 0 && !JOINED.includes(getRulesKind(modelFields));

  const getNote = (entry: ScoredEntry, isDoubtful: boolean) => {
    if (entry.target.athleteIds.length === 0) return 'Sem atletas: peça à organização ou à delegação para montar a equipe';
    if (canEdit && isUnsaved(entry)) return 'Não foi salva: toque para terminar';
    if (isDoubtful) return `Notas diferentes: ${joinNames([...new Set(entry.all.map(read))])}`;
    if (entry.isIncomplete) return 'Falta a nota de quem entrou depois';
    if (!entry.mine && entry.others.length > 0) return 'Nota de outro juiz';
    return entry.otherHeats;
  };
  const listed = entries.map((entry): ScoreListEntry => {
    const { id, name, number, detail, all, own, mine, isWaiting, target: { athleteIds } } = entry;
    const isDoubtful = hasTwoAnswers(fields, all);
    const opensOther = canEdit && onEdit;
    // Com marca na fila, a ficha mostraria o valor antigo. Sem atletas não há em quem gravar.
    const canOpen = canEdit ? athleteIds.length > 0 && (!isWaiting || !!onEdit) : all.length > 0;
    return {
      id, name, number, isWaiting,
      details: [detail],
      scores: own,
      score: all.length > 0 ? readScore(fields, joinScores(fields, entry), modelFields) : null,
      isMine: !!mine,
      isConfirmed: all.length > 0 && all.every(({ values }) => isConfirmed(values)),
      hasTwoAnswers: isDoubtful,
      note: getNote(entry, isDoubtful),
      onOpen: canOpen ? () => opensOther ? onEdit(id) : panel.open(id) : undefined,
    };
  });

  const open = entries.find(({ id }) => id === panel.value);
  const title = open && [open.number && `Nº ${open.number}`, open.name].filter(Boolean).join(', ');
  return (
    <>
      <ScoreList
        key={heat}
        eventId={eventId}
        modalityId={modalityId}
        judgeId={judgeId}
        context={context}
        place={heatLabel ? `na ${heatLabel}` : undefined}
        fields={fields}
        modelFields={modelFields}
        entries={listed}
        canEdit={canEdit}
        isTeam={isTeam}
        hasFilters={hasFilters}
        waitingCount={waitingCount}
      />
      {open && !canEdit && (
        <ScoreDetails title={title!} context={context} onClose={panel.close}>
          {open.members && <p className="break-words text-sm text-muted-foreground">{open.members.join(', ')}</p>}
          {open.all.map(score => (
            <div key={score.id}>
              {score.judgeId !== judgeId && <p className="mb-1 text-sm font-medium">Nota de outro juiz</p>}
              <ScoreValues fields={fields} score={score} />
            </div>
          ))}
        </ScoreDetails>
      )}
      {open && canEdit && !open.isWaiting && open.target.athleteIds.length > 0 && (needsQuestion(open) && !accepted.includes(getKey(open.id)) ? (
        <SecondScoreQuestion name={open.name} results={open.others.map(read)} onAccept={() => setAccepted([...accepted, getKey(open.id)])} onClose={panel.close} />
      ) : (
        <ScoreDialog
          key={getKey(open.id)}
          title={title!}
          name={open.name}
          context={context}
          members={open.members}
          fields={fields}
          score={open.mine}
          hints={[
            ...open.others.map(score => `Nota de outro juiz: ${read(score)}`),
            ...(open.otherHeats ? [open.otherHeats] : []),
          ]}
          warning={open.isIncomplete ? 'Nem todos os atletas da equipe estão com esta nota. Salve de novo para valer para todos.' : undefined}
          peers={entries.filter(({ id }) => id !== open.id).flatMap(({ all }) => all.map(({ values }) => values))}
          target={{ eventId, modalityId, modelId, judgeId, target: open.target, heatKey }}
          draft={drafts[getKey(open.id)] ?? toDraft(fields, open.mine)}
          onDraft={draft => setDraft(open.id, draft)}
          onClose={panel.close}
        />
      ))}
    </>
  );
}

interface SecondScoreQuestionProps {
  name: string;
  results: string[];
  onAccept: () => void;
  onClose: () => void;
}

/** Duas notas onde só vale uma deixam a prova sem resultado: o juiz confirma que é isso mesmo */
function SecondScoreQuestion({ name, results, onAccept, onClose }: SecondScoreQuestionProps) {
  usePauseRefresh();
  return (
    <ConfirmDialog
      title="Dar outra nota?"
      description={<><strong className="text-foreground">{name}</strong> já tem nota de {results.length === 1 ? 'outro juiz' : 'outros juízes'}: <strong className="text-foreground">{joinNames(results)}</strong>. Se {results.length === 1 ? 'as duas' : 'elas'} forem diferentes, ninguém sabe qual vale.</>}
      confirmLabel="Dar nota assim mesmo"
      onConfirm={onAccept}
      onClose={onClose}
    />
  );
}
