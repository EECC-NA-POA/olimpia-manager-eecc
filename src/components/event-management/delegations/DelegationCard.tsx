import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnswerReview } from '@/components/auth/AnswerReview';
import { Button } from '@/components/ui/button';
import type { Delegation } from '@/lib/api/delegations';
import { joinNames } from '@/lib/text';
import { cn } from '@/lib/utils';
import type { DelegationQuestion } from './DelegationDialog';
import { bit, rich, t } from '@/i18n/t';

const describeBranches = (names: string[]) => {
  const shown = names.length > 3 ? [...names.slice(0, 2), t`mais ${names.length - 2}`] : names;
  return t`${names.length === 1 ? bit`1 sede` : bit`${names.length} sedes`}: ${joinNames(shown)}`;
};

const QUESTIONS: DelegationQuestion[] = ['name', 'branches', 'people'];

interface DelegationCardProps {
  delegation: Delegation;
  readOnly: boolean;
  onChange: (question: DelegationQuestion) => void;
  onRemove: () => void;
}

export function DelegationCard({ delegation, readOnly, onChange, onRemove }: DelegationCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const branchNames = delegation.branches.map(({ nome }) => nome);
  const people = joinNames(delegation.representatives.map(({ name }) => name));

  return (
    <li className="overflow-hidden rounded-xl border bg-card">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="flex min-h-14 w-full items-start gap-3 p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="min-w-0 flex-1 space-y-1 break-words text-sm">
          <span className="block text-base font-semibold leading-snug">{delegation.name}</span>
          {!isOpen && (
            <>
              {branchNames.length > 0
                ? <span className="block text-muted-foreground">{describeBranches(branchNames)}</span>
                : <span className="block font-medium text-amber-800">{t('Falta escolher as sedes')}</span>}
              {people
                ? <span className="block text-muted-foreground">{rich`Representa: ${<span className="text-foreground">{people}</span>}`}</span>
                : <span className="block font-medium text-amber-800">{t('Falta escolher quem representa')}</span>}
            </>
          )}
        </span>
        <ChevronDown className={cn('mt-0.5 h-5 w-5 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} aria-hidden />
      </button>
      {isOpen && (
        <div className="space-y-2 px-4 pb-3">
          {delegation.description && <p className="break-words text-sm text-muted-foreground">{delegation.description}</p>}
          <AnswerReview
            actionLabel={t('Mudar')}
            disabled={readOnly}
            onCorrect={step => onChange(QUESTIONS[step])}
            items={[
              { label: t('Sedes'), value: joinNames(branchNames), step: 1 },
              { label: t('Quem representa'), value: people || t('Ninguém ainda'), step: 2 },
            ]}
          />
          {!readOnly && (
            <div className="flex flex-wrap justify-between gap-x-2">
              <Button variant="ghost" className="-ml-3 px-3" onClick={() => onChange('name')}>{t('Mudar o nome')}</Button>
              <Button variant="ghost" className="-mr-3 px-3 text-red-700 hover:bg-red-50 hover:text-red-700" onClick={onRemove}>{t('Remover delegação')}</Button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
