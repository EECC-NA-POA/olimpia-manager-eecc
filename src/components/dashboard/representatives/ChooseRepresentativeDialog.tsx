import { QuestionDialog } from '@/components/ui/question-dialog';
import type { BranchOption } from '@/hooks/useBranchOptions';
import { type EventModality, getModalityLabel } from '@/hooks/useEventModalities';
import { useConfirmedAthletes } from '@/hooks/useModalityEnrollments';
import { useAddRepresentative } from '@/hooks/useModalityRepresentatives';
import { useSingleTap } from '@/hooks/useSingleTap';
import { ListRow } from '../components/ListRow';
import { QuerySection } from '../components/QuerySection';
import { SearchableList } from '../components/SearchableList';
import { t } from '@/i18n/t';

interface ChooseRepresentativeDialogProps {
  eventId: string;
  branch: BranchOption;
  modality: EventModality;
  /** Quem já representa a modalidade */
  currentIds: string[];
  onClose: () => void;
}

/** Tocar no nome já escolhe */
export function ChooseRepresentativeDialog({ eventId, branch, modality, currentIds, onClose }: ChooseRepresentativeDialogProps) {
  const athletes = useConfirmedAthletes(eventId, modality.id, [branch.id]);
  const add = useAddRepresentative(branch.id);
  const tapOnce = useSingleTap();
  const candidates = athletes.data?.filter(({ id }) => !currentIds.includes(id));

  return (
    <QuestionDialog
      title={t`Quem representa ${getModalityLabel(modality)}?`}
      description={candidates?.length ? t`${branch.nome}. Toque no nome para escolher.` : branch.nome}
      isSaving={add.isPending}
      onClose={onClose}
    >
      <QuerySection query={{ ...athletes, data: candidates }} errorMessage={t('Não foi possível carregar os atletas')}>
        {people => people.length === 0 ? (
          <p className="py-2">
            {currentIds.length > 0
              ? t('Todos os confirmados desta sede já são representantes.')
              : t('Ninguém desta sede tem inscrição confirmada nesta modalidade. Confirme a inscrição em Inscrições e volte aqui.')}
          </p>
        ) : (
          <SearchableList items={people} getText={({ name }) => name}>
            {({ id, name }) => (
              <ListRow
                key={id}
                title={name}
                disabled={add.isPending}
                isBusy={add.isPending && add.variables?.athleteId === id}
                onClick={() => tapOnce(() => add.mutate({ modalityId: modality.id, athleteId: id, name }, { onSuccess: onClose }))}
              />
            )}
          </SearchableList>
        )}
      </QuerySection>
    </QuestionDialog>
  );
}
