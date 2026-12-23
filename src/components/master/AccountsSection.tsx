import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, UserPlus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { Pager } from '@/components/dashboard/components/Pager';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { SECTION_PARAM } from '@/components/event-management/scoring-rules/setupLink';
import { Button } from '@/components/ui/button';
import { RowList } from '@/components/ui/row-list';
import { formatPhone, onlyDigits } from '@/lib/masks';
import { matchesSearch } from '@/lib/text';
import { type Account, fetchAccounts, getAccountProblem } from '@/services/userManagementService';
import { AccountDialog } from './AccountDialog';

/** Na URL, como a seção: o "voltar" do celular sai do cadastro e volta para a lista */
export const NEW_ACCOUNT_PARAM = 'conta';

const ACCOUNTS_PER_PAGE = 10;

const matchesAccount = ({ name, email, branchName, documentNumber }: Account, search: string) => {
  const digits = onlyDigits(search);
  return matchesSearch(`${name} ${email ?? ''} ${branchName ?? ''}`, search)
    || (digits.length > 2 && onlyDigits(documentNumber).includes(digits));
};

export function AccountsSection() {
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: fetchAccounts });
  return (
    <QuerySection query={accounts} errorMessage="Não foi possível carregar as contas">
      {everyone => <AccountList accounts={everyone} />}
    </QuerySection>
  );
}

function AccountList({ accounts }: { accounts: Account[] }) {
  const [, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  const withProblem = accounts.filter(getAccountProblem);
  const found = (onlyProblems ? withProblem : accounts).filter(account => matchesAccount(account, search));
  const totalPages = Math.ceil(found.length / ACCOUNTS_PER_PAGE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const openAccount = accounts.find(({ id }) => id === openId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-base"><strong>{accounts.length}</strong> {accounts.length === 1 ? 'conta' : 'contas'}</p>
        <Button onClick={() => setParams({ [SECTION_PARAM]: 'contas', [NEW_ACCOUNT_PARAM]: 'nova' })}>
          <UserPlus />
          Criar conta
        </Button>
      </div>
      <SearchInput
        value={search}
        onChange={text => { setSearch(text); setPage(1); }}
        label="Buscar por nome, e-mail, documento ou sede"
      />
      {withProblem.length > 0 && (
        <Button
          variant="outline"
          aria-pressed={onlyProblems}
          className="w-full justify-between text-base md:w-auto"
          onClick={() => { setOnlyProblems(!onlyProblems); setPage(1); }}
        >
          {onlyProblems
            ? 'Ver todas as contas'
            : `${withProblem.length} ${withProblem.length === 1 ? 'conta' : 'contas'} com problema`}
          <ChevronRight className="text-primary" />
        </Button>
      )}

      {found.length === 0 ? (
        <EmptyState title="Ninguém com esse nome, documento ou sede" />
      ) : (
        <RowList
          label="Contas"
          gridClassName="md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)]"
          rows={found.slice((currentPage - 1) * ACCOUNTS_PER_PAGE, currentPage * ACCOUNTS_PER_PAGE)}
          rowKey={({ id }) => id}
          onPick={({ id }) => setOpenId(id)}
          columns={[
            { header: 'Nome', cell: ({ name }) => name },
            {
              header: 'Contato',
              className: 'hidden md:block',
              cell: ({ email, phone }) => <><span className="block truncate">{email}</span>{formatPhone(phone)}</>,
            },
            { header: 'Sede', cell: ({ branchName }) => branchName ?? 'Sem sede', className: 'md:text-base md:text-foreground' },
            {
              header: 'Situação',
              cell: account => {
                const problem = getAccountProblem(account);
                if (problem) return <span className="font-medium text-olimpics-orange-strong">{problem}</span>;
                return account.isDependent && 'Dependente';
              },
            },
          ]}
        />
      )}
      <Pager page={currentPage} totalPages={totalPages} onChange={setPage} />

      {openAccount && <AccountDialog account={openAccount} onClose={() => setOpenId(null)} />}
    </div>
  );
}
