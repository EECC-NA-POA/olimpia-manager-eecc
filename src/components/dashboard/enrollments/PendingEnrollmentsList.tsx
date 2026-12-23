import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { PendingEnrollment } from '@/hooks/usePendingEnrollments';
import { isPaymentSettled } from '@/lib/athleteStatus';
import { matchesSearch } from '@/lib/text';
import type { AthleteManagement } from '@/types/api';
import { cn } from '@/lib/utils';
import { Pager } from '../components/Pager';
import { useReviewEnrollments, type ReviewStatus } from './useReviewEnrollments';

const ATHLETES_PER_PAGE = 10;

interface AthleteGroup {
  id: string;
  name: string;
  branch: string;
  isPaid: boolean;
  enrollments: PendingEnrollment[];
}

interface Question {
  group: AthleteGroup;
  enrollments: PendingEnrollment[];
  status: ReviewStatus;
}

const groupByAthlete = (enrollments: PendingEnrollment[], paidIds: Set<string>): AthleteGroup[] => {
  const groups = new Map<string, AthleteGroup>();
  for (const enrollment of enrollments) {
    const { atleta_id: id, nome_atleta: name, filial: branch } = enrollment;
    const group = groups.get(id) ?? { id, name, branch, isPaid: paidIds.has(id), enrollments: [] };
    group.enrollments.push(enrollment);
    groups.set(id, group);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
};

interface PendingEnrollmentsListProps {
  enrollments: PendingEnrollment[];
  /** A mesma lista da seção Atletas: as duas telas têm de dizer a mesma coisa sobre o pagamento */
  athletes: AthleteManagement[];
  readOnly: boolean;
}

export function PendingEnrollmentsList({ enrollments, athletes, readOnly }: PendingEnrollmentsListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const [chosenPage, setChosenPage] = useState(1);
  const [question, setQuestion] = useState<Question | null>(null);
  const [reason, setReason] = useState('');
  const { review, savingIds } = useReviewEnrollments();

  const groups = useMemo(() => {
    const paid = athletes.filter(({ status_pagamento }) => isPaymentSettled(status_pagamento));
    return groupByAthlete(enrollments, new Set(paid.map(({ id }) => id)));
  }, [enrollments, athletes]);
  const foundGroups = groups.filter(({ name }) => matchesSearch(name, search));
  const totalPages = Math.max(1, Math.ceil(foundGroups.length / ATHLETES_PER_PAGE));
  const page = Math.min(chosenPage, totalPages);

  const ask = (nextQuestion: Question) => {
    // Aprovar quem já pagou é o caminho comum: vai direto
    if (nextQuestion.status === 'confirmado' && nextQuestion.group.isPaid) {
      review(nextQuestion.enrollments.map(({ id }) => id), 'confirmado');
      return;
    }
    setReason('');
    setQuestion(nextQuestion);
  };

  const handleConfirm = () => {
    if (!question) return;
    review(question.enrollments.map(({ id }) => id), question.status, question.status === 'rejeitado' ? reason.trim() : '');
    setQuestion(null);
  };

  const goToPage = (newPage: number) => {
    setChosenPage(newPage);
    listRef.current?.scrollIntoView({ block: 'start' });
  };

  const questionModalities = question?.enrollments.map(({ modalidade_nome }) => modalidade_nome).join(', ');

  return (
    <div ref={listRef} className="scroll-mt-20 space-y-4">
      {groups.length > ATHLETES_PER_PAGE && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Buscar por nome"
            placeholder="Buscar por nome"
            value={search}
            onChange={event => { setSearch(event.target.value); setChosenPage(1); }}
            className="pl-9"
          />
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        {foundGroups.length === 1 ? '1 pessoa' : `${foundGroups.length} pessoas`} com inscrição para aprovar
      </p>

      <ul className="space-y-4">
        {foundGroups.slice((page - 1) * ATHLETES_PER_PAGE, page * ATHLETES_PER_PAGE).map(group => {
          const isGroupSaving = group.enrollments.some(({ id }) => savingIds.includes(id));
          return (
            <li key={group.id} className={cn('overflow-hidden rounded-xl border bg-card', !group.isPaid && 'border-amber-300')}>
              <div className={cn('space-y-1 px-4 py-3', group.isPaid ? 'bg-muted/40' : 'bg-amber-50')}>
                <h3 className="break-words font-semibold">{group.name}</h3>
                <p className="text-sm text-muted-foreground">{group.branch}</p>
                {!group.isPaid && (
                  <p className="flex items-center gap-1.5 text-sm font-medium text-amber-800">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Pagamento ainda não confirmado
                  </p>
                )}
              </div>

              <ul className="divide-y border-t">
                {group.enrollments.map(enrollment => (
                  <li key={enrollment.id} className="space-y-3 px-4 py-3 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{enrollment.modalidade_nome}</p>
                      {enrollment.data_inscricao && (
                        <p className="text-sm text-muted-foreground">
                          Pedido em {new Date(enrollment.data_inscricao).toLocaleDateString('pt-BR')}
                        </p>
                      )}
                    </div>
                    {!readOnly && (
                      <ReviewButtons
                        name={enrollment.modalidade_nome}
                        isSaving={savingIds.includes(enrollment.id)}
                        onReview={status => ask({ group, enrollments: [enrollment], status })}
                      />
                    )}
                  </li>
                ))}
              </ul>

              {!readOnly && group.enrollments.length > 1 && (
                <div className="border-t bg-muted/40 px-4 py-3">
                  <ReviewButtons
                    name={`todas as ${group.enrollments.length} de ${group.name}`}
                    suffix={` as ${group.enrollments.length}`}
                    isSaving={isGroupSaving}
                    onReview={status => ask({ group, enrollments: group.enrollments, status })}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Pager page={page} totalPages={totalPages} onChange={goToPage} />

      {question?.status === 'confirmado' && (
        <ConfirmDialog
          title="Aprovar sem pagamento confirmado?"
          description={`O pagamento de ${question.group.name} ainda não foi confirmado. Vai aprovar: ${questionModalities}.`}
          confirmLabel="Aprovar mesmo assim"
          onConfirm={handleConfirm}
          onClose={() => setQuestion(null)}
        />
      )}
      {question?.status === 'rejeitado' && (
        <ConfirmDialog
          title={question.enrollments.length === 1 ? 'Reprovar a inscrição?' : `Reprovar ${question.enrollments.length} inscrições?`}
          description={`${question.group.name} não vai participar de: ${questionModalities}.`}
          confirmLabel="Reprovar"
          destructive
          onConfirm={handleConfirm}
          onClose={() => setQuestion(null)}
        >
          <div className="space-y-2">
            <label htmlFor="rejection-reason" className="text-sm font-medium">Motivo (opcional)</label>
            <Textarea
              id="rejection-reason"
              rows={3}
              value={reason}
              onChange={event => setReason(event.target.value)}
              placeholder="Ex.: idade fora da categoria"
            />
          </div>
        </ConfirmDialog>
      )}
    </div>
  );
}

interface ReviewButtonsProps {
  /** O que está sendo aprovado, para o leitor de tela */
  name: string;
  suffix?: string;
  isSaving: boolean;
  onReview: (status: ReviewStatus) => void;
}

function ReviewButtons({ name, suffix = '', isSaving, onReview }: ReviewButtonsProps) {
  return (
    <div className="flex shrink-0 gap-2">
      <Button
        variant="outline"
        className="flex-1 border-red-600 px-3 text-red-700 hover:bg-red-50 hover:text-red-700 sm:flex-none"
        disabled={isSaving}
        aria-label={`Reprovar ${name}`}
        onClick={() => onReview('rejeitado')}
      >
        Reprovar{suffix}
      </Button>
      <Button
        className="flex-1 bg-green-700 px-3 text-white hover:bg-green-800 sm:flex-none"
        disabled={isSaving}
        aria-label={`Aprovar ${name}`}
        onClick={() => onReview('confirmado')}
      >
        {isSaving && <Loader2 className="mr-1.5 h-4 w-4 shrink-0 animate-spin" />}
        Aprovar{suffix}
      </Button>
    </div>
  );
}
