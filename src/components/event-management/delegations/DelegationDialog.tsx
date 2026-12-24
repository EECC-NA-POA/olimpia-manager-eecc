import { useState } from 'react';
import { BranchChecklist } from '@/components/BranchChecklist';
import { CheckRow } from '@/components/dashboard/components/CheckRow';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchableList } from '@/components/dashboard/components/SearchableList';
import { QuestionDialog } from '@/components/ui/question-dialog';
import { TextField } from '@/components/ui/text-field';
import { useDelegationCandidates, useSaveDelegation } from '@/hooks/useDelegations';
import { useEventBranches } from '@/hooks/useEventBranches';
import type { Delegation, DelegationAnswers } from '@/lib/api/delegations';
import { t } from '@/i18n/t';

export type DelegationQuestion = 'name' | 'branches' | 'people';

const QUESTIONS: DelegationQuestion[] = ['name', 'branches', 'people'];
const TITLES: Record<DelegationQuestion, string> = {
  name: t('Como se chama a delegação?'),
  branches: t('Quais sedes fazem parte?'),
  people: t('Quem representa a delegação?'),
};

interface DelegationDialogProps {
  eventId: string;
  /** Todas do evento: uma pessoa só representa uma delegação */
  delegations: Delegation[];
  /** Nulo = delegação nova, com as três perguntas. Senão, só a pergunta que vai mudar. */
  delegation: Delegation | null;
  question: DelegationQuestion;
  onClose: () => void;
}

export function DelegationDialog({ eventId, delegations, delegation, question: firstQuestion, onClose }: DelegationDialogProps) {
  const branches = useEventBranches(eventId);
  const candidates = useDelegationCandidates(eventId);
  const save = useSaveDelegation(eventId, delegation);
  const [initial] = useState<DelegationAnswers>(() => ({
    name: delegation?.name ?? '',
    description: delegation?.description ?? '',
    branchIds: delegation?.branches.map(({ id }) => id) ?? [],
    personIds: delegation?.representatives.map(({ id }) => id) ?? [],
  }));
  const [answers, setAnswers] = useState(initial);
  const [step, setStep] = useState(0);
  const [showErrors, setShowErrors] = useState(false);

  const question = delegation ? firstQuestion : QUESTIONS[step];
  const isLast = !!delegation || step === QUESTIONS.length - 1;
  const answer = (change: Partial<DelegationAnswers>) => setAnswers(current => ({ ...current, ...change }));

  const errors: Record<DelegationQuestion, string | false> = {
    name: !answers.name.trim() && t('Escreva o nome'),
    branches: answers.branchIds.length === 0 && t('Escolha pelo menos uma sede'),
    people: false,
  };

  const goTo = (target: number) => {
    setShowErrors(false);
    setStep(target);
  };

  const handleSubmit = () => {
    if (errors[question]) setShowErrors(true);
    else if (!isLast) goTo(step + 1);
    else save.mutate({ ...answers, name: answers.name.trim(), description: answers.description.trim() }, { onSuccess: onClose });
  };

  const getSubmitLabel = () => {
    if (delegation) return t('Salvar');
    if (!isLast) return t('Continuar');
    return answers.personIds.length > 0 ? t('Criar delegação') : t('Criar e escolher depois');
  };

  return (
    <QuestionDialog
      title={TITLES[question]}
      description={question !== 'name' && answers.name}
      step={step}
      onBack={() => goTo(step - 1)}
      onClose={onClose}
      isDirty={JSON.stringify(answers) !== JSON.stringify(initial)}
      isSaving={save.isPending}
      submitLabel={getSubmitLabel()}
      onSubmit={handleSubmit}
    >
      {question === 'name' && (
        <>
          <TextField
            data-autofocus
            label={t('Nome da delegação')}
            hideLabel={!initial.description}
            placeholder={t('Ex.: Delegação Sul')}
            value={answers.name}
            onChange={name => answer({ name })}
            error={showErrors && errors.name}
          />
          {initial.description && (
            <TextField label={t('Descrição (opcional)')} value={answers.description} onChange={description => answer({ description })} />
          )}
        </>
      )}

      {question === 'branches' && (
        <QuerySection query={branches} errorMessage={t('Não foi possível carregar as sedes')}>
          {data => (
            <>
              <p className="text-sm font-medium" aria-live="polite">
                {answers.branchIds.length === 1 ? t('1 sede marcada') : t`${answers.branchIds.length} sedes marcadas`}
              </p>
              <BranchChecklist
                // Sede que saiu do evento e continua na delegação também aparece, para poder sair
                branches={[...data, ...(delegation?.branches ?? []).filter(({ id }) => !data.some(branch => branch.id === id))]}
                selectedIds={answers.branchIds}
                initialState={(delegation?.branches[0] ?? data[0])?.estado}
                onChange={branchIds => answer({ branchIds })}
              />
              {showErrors && errors.branches && <p role="alert" data-form-error className="text-sm text-red-700">{errors.branches}</p>}
            </>
          )}
        </QuerySection>
      )}

      {question === 'people' && (
        <QuerySection query={candidates} errorMessage={t('Não foi possível carregar as pessoas')}>
          {data => {
            // Quem não veio na lista e continua na delegação também aparece, para poder sair
            const formerPeople = (delegation?.representatives ?? []).filter(({ id }) => !data.some(person => person.id === id));
            const people = [
              ...data.map(({ branchName, ...person }) => ({ ...person, detail: branchName })),
              ...formerPeople.map(person => ({ ...person, detail: t('Confira se ainda tem o papel Representante de Delegação') })),
            ];
            if (people.length === 0) {
              return (
                <p className="py-2">
                  {t('Não encontramos ninguém com o papel Representante de Delegação. Se o evento já tem representantes, o seu acesso não consegue ver quem são. Se não tem, peça a quem tem o acesso Master para dar esse papel à pessoa.')}
                </p>
              );
            }
            return (
              <SearchableList items={people} getText={({ name, detail }) => `${name} ${detail}`} searchLabel={t('Buscar por nome ou sede')}>
                {({ id, name, detail }) => {
                  const otherDelegation = delegations.find(other => other.id !== delegation?.id && other.representatives.some(person => person.id === id));
                  return (
                    <li key={id}>
                      <CheckRow
                        label={name}
                        detail={otherDelegation ? t`Já está em ${otherDelegation.name}` : detail}
                        checked={answers.personIds.includes(id)}
                        disabled={!!otherDelegation}
                        onChange={isOn => answer({ personIds: isOn ? [...answers.personIds, id] : answers.personIds.filter(current => current !== id) })}
                      />
                    </li>
                  );
                }}
              </SearchableList>
            );
          }}
        </QuerySection>
      )}
    </QuestionDialog>
  );
}
