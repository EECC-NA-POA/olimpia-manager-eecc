import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { usePauseRefresh } from '@/hooks/useAutoRefresh';
import type { Score, ScoreTarget } from '@/lib/api/scores';
import { getPlanText } from '@/lib/planText';
import { joinNames } from '@/lib/text';
import { FINAL_HEAT, isConfirmed } from '@/lib/scoring';
import { getRulesKind, type TemplateKind } from '@/lib/scoringTemplates';
import { describeScore, hasTwoAnswers, joinScores, listConflict, readScore } from './readScore';
import { ScoreDetails, ScoreValues } from './ScoreDetails';
import { ScoreDialog } from './ScoreDialog';
import { isSameDraft, toDraft, useScoreDrafts } from './scoreDraft';
import type { ScoringContext } from './ScoringData';
import { ScoreList, type ScoreListEntry } from './ScoreList';
import { getTargetId, useScorePanel } from './useScorePanel';
import { bit, rich, t } from '@/i18n/t';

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
  /** Entrou gente na equipe depois da nota, ou o envio caiu no meio */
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
  /** Abre outra tela no lugar da ficha */
  onEdit?: (id: string) => void;
}

/** A lista e a ficha de nota, para pessoas e para equipes */
export function ScoreSheets({
  eventId, judgeId, modalityId, modelId, modelFields, fields, context, heat, heatLabel, heatKey, entries, canEdit, isTeam, hasFilters, waitingCount, onEdit,
}: ScoreSheetsProps) {
  const panel = useScorePanel();
  const drafts = useScoreDrafts(`notas-nao-salvas:${judgeId}:${eventId}:${modalityId}`);
  /** De quem é a ficha na tela: a nota de outro juiz que chega com ela aberta não a troca pela pergunta */
  const [formId, setFormId] = useState<string>();
  const isUnsaved = ({ target, mine }: ScoredEntry) => {
    const saved = toDraft(fields, mine);
    const draft = drafts.get(getTargetId(target), saved);
    return !!draft && !isSameDraft(fields, draft, saved);
  };

  const read = ({ values }: Score) => describeScore(readScore(fields, values, modelFields));
  const needsQuestion = ({ mine, others }: ScoredEntry) => !mine && others.length > 0 && !JOINED.includes(getRulesKind(modelFields));

  const getNote = (entry: ScoredEntry, isDoubtful: boolean) => {
    if (entry.target.athleteIds.length === 0) return t('Sem atletas: peça à organização ou à delegação para montar a equipe');
    if (canEdit && isUnsaved(entry)) return t('Não foi salva: toque aqui');
    // Antes das notas diferentes, que o alto da lista também diz: só este juiz pode completar
    if (entry.isIncomplete) return t('Falta a nota de parte da equipe');
    // O número não se separa da unidade no fim da linha
    if (isDoubtful) return t`Notas diferentes: ${joinNames(listConflict(fields, entry.all, modelFields))}`.replace(/(\d) /g, '$1\u00a0');
    if (!entry.mine && entry.others.length > 0) return t('Nota de outro juiz');
    return entry.otherHeats;
  };
  const listed = entries.map((entry): ScoreListEntry => {
    const { id, name, number, detail, all, own, mine, isWaiting, target } = entry;
    // Na banca, cada jurado dá a dele
    const isDoubtful = getRulesKind(modelFields) !== 'criteria' && hasTwoAnswers(fields, all);
    // Sem atletas não há em quem gravar
    const canOpen = canEdit ? target.athleteIds.length > 0 : all.length > 0;
    return {
      id, name, number, isWaiting,
      details: [detail],
      scores: own,
      score: all.length > 0 ? readScore(fields, joinScores(fields, entry), modelFields) : null,
      isMine: !!mine,
      isConfirmed: all.length > 0 && all.every(({ values }) => isConfirmed(values)),
      hasTwoAnswers: isDoubtful,
      isUnsaved: isUnsaved(entry) || entry.isIncomplete,
      note: getNote(entry, isDoubtful),
      onOpen: canOpen ? () => canEdit && onEdit ? onEdit(id) : panel.open(target) : undefined,
    };
  });

  const open = entries.find(({ target }) => panel.isOpen(target));
  const openId = open && getTargetId(open.target);
  const asks = !!open && openId !== formId && needsQuestion(open);
  if (!asks && openId !== formId) setFormId(openId);
  const saved = toDraft(fields, open?.mine);
  const otherResults = [...new Set(open?.others.map(read))];
  const title = open && [open.number && t`Nº ${open.number}`, open.name].filter(Boolean).join(', ');
  return (
    <>
      <ScoreList
        key={heat}
        modalityId={modalityId}
        context={context}
        place={heat === FINAL_HEAT ? t('na final') : heatLabel ? t`${getPlanText(modelFields).turn.isMasculine ? bit`no` : bit`na`} ${heatLabel}` : undefined}
        fields={fields}
        modelFields={modelFields}
        entries={listed}
        canEdit={canEdit}
        isTeam={isTeam}
        hasFilters={hasFilters}
        waitingCount={waitingCount}
      />
      {open && !canEdit && open.all.length > 0 && (
        <ScoreDetails title={title!} context={context} onClose={panel.close}>
          {open.members && <p className="break-words text-sm text-muted-foreground">{open.members.join(', ')}</p>}
          {open.all.map(score => (
            <div key={score.id}>
              {score.judgeId !== judgeId && <p className="mb-1 text-sm font-medium">{t('Nota de outro juiz')}</p>}
              <ScoreValues fields={fields} score={score} />
            </div>
          ))}
        </ScoreDetails>
      )}
      {open && canEdit && open.target.athleteIds.length > 0 && (asks ? (
        <SecondScoreQuestion name={open.name} results={otherResults} onAccept={() => setFormId(openId)} onClose={panel.close} />
      ) : (
        <ScoreDialog
          key={openId}
          title={title!}
          name={open.name}
          context={context}
          members={open.members}
          fields={fields}
          score={open.mine}
          own={open.own}
          hints={[
            ...otherResults.map(result => t`Nota de outro juiz: ${result}`),
            ...(open.otherHeats ? [open.otherHeats] : []),
          ]}
          warning={open.isIncomplete ? t('Nem todos os atletas da equipe estão com esta nota. Salve de novo para valer para todos.') : undefined}
          peers={entries.filter(({ id }) => id !== open.id).flatMap(({ all }) => all.map(({ values }) => values))}
          target={{ modalityId, modelId, target: open.target, heatKey }}
          unsaved={drafts.get(openId!, saved)}
          onDraft={draft => drafts.set(openId!, saved, draft)}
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
      title={t('Dar outra nota?')}
      description={<>{rich`${<strong className="text-foreground">{name}</strong>} já tem nota de ${results.length === 1 ? bit`outro juiz` : bit`outros juízes`}: ${<strong className="text-foreground">{joinNames(results)}</strong>}. Se ${results.length === 1 ? bit`as duas` : bit`elas`} forem diferentes, ninguém sabe qual vale.`}</>}
      confirmLabel={t('Dar nota assim mesmo')}
      onConfirm={onAccept}
      onClose={onClose}
    />
  );
}
