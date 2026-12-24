import { Link } from 'react-router-dom';
import { getSetupSearch } from '@/components/event-management/scoring-rules/setupLink';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { JudgesTable } from '@/components/venue/JudgesTable';
import { PAIR, StageScene, StageSign } from '@/components/venue/StageScene';
import { useAuth } from '@/contexts/AuthContext';
import type { Entrant } from '@/hooks/useEntrants';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useJudgeNames } from '@/hooks/useJudgeNames';
import { AREAS, canAccessArea } from '@/lib/access/roles';
import { readHeatPlan } from '@/lib/heats';
import { getFirstName } from '@/lib/names';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { CriteriaVenue } from '@/lib/venues';
import { isWorkVenue } from '@/lib/venues/criteria';
import { describeSituation, describeVotes, OWN_SHEET, type PanelScore } from '@/lib/votes';
import type { CampoModelo } from '@/types/dynamicScoring';
import { bit, rich, t } from '@/i18n/t';

interface JudgesDialogProps {
  modality: EventModality;
  fields: CampoModelo[];
  entrant: Entrant;
  panel: PanelScore;
  /** A mesma da peça na montagem */
  color: number;
  onClose: () => void;
}

/** A nota de cada jurado para uma pessoa ou equipe, com o nome deles. Só a organização abre. */
export function JudgesDialog({ modality, fields, entrant, panel: score, color, onClose }: JudgesDialogProps) {
  const { user } = useAuth();
  const { votes, panel, average, situation } = score;
  const names = useJudgeNames([...new Set(votes.flatMap(({ judgeId }) => judgeId ?? []))]);
  const place = getModalityVenue(modality, fields) as CriteriaVenue | null;
  const number = readHeatPlan(fields)?.places.find(({ id }) => id === entrant.id)?.lane ?? null;
  const missing = (panel ?? 0) - votes.length;

  const seats = Array.from({ length: Math.max(panel ?? 0, votes.length) }, (_, index) => {
    const vote = votes[index];
    if (!vote) return { name: t('Falta') };
    const judge = names.data?.get(vote.judgeId ?? '')?.name;
    return { mark: vote.total.text, name: vote.sheet === OWN_SHEET ? judge && getFirstName(judge) : t`Folha ${vote.sheet}` };
  });

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md gap-3 p-4 pt-3">
        <div className="pr-10">
          <DialogTitle className="text-lg leading-6">{entrant.name}</DialogTitle>
          <DialogDescription>{getModalityLabel(modality)}</DialogDescription>
        </div>
        <div className="overflow-hidden rounded-2xl">
          <StageScene place={place} cast={entrant.members ? PAIR.map(person => ({ ...person, color })) : [{ color, isWoman: entrant.isWoman }]} />
          <StageSign place={place} number={number} name={entrant.name} next={(situation && describeSituation(situation, isWorkVenue(place))) ?? describeVotes(score) ?? undefined} />
          {seats.length > 0 && <JudgesTable label={t('Nota de cada jurado')} seats={seats} className="mt-1" />}
        </div>
        {average && <p className="flex items-baseline justify-center gap-3 text-lg">{rich`Média ${<strong className="font-display text-5xl font-bold tabular-nums">{average.text}</strong>}`}</p>}
        {!situation && missing > 0 && (
          <p>{t`${missing === 1 ? bit`Falta a nota de 1 jurado.` : bit`Falta a nota de ${missing} jurados.`} Se algum não veio, diminua “Quantos jurados” nas regras: nenhuma nota se perde.`}</p>
        )}
        {!situation && missing < 0 && panel !== null && (
          <p>{t('Há mais notas do que jurados. Uma folha pode ter sido passada duas vezes: peça para quem passou apagar a repetida, ou aumente “Quantos jurados” nas regras.')}</p>
        )}
        {!situation && missing !== 0 && panel !== null && canAccessArea(user, 'administracao') && (
          <Button asChild variant="outline" size="lg" className="text-base"><Link to={`${AREAS.administracao.path}${getSetupSearch(modality.id)}`}>{t('Abrir as regras')}</Link></Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
