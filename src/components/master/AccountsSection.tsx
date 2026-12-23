import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, UserPlus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { PageActions } from '@/components/navigation/PageHeader';
import { SECTION_PARAM } from '@/components/navigation/tasks';
import { Button } from '@/components/ui/button';
import { RowList } from '@/components/ui/row-list';
import { formatPhone, onlyDigits } from '@/lib/masks';
import { matchesSearch } from '@/lib/text';
import { type Account, fetchAccounts, getAccountProblem } from '@/services/userManagementService';
import { AccountDialog } from './AccountDialog';

/** Na URL, como a seção: o "voltar" do celular sai do cadastro e volta para a lista */
export const NEW_ACCOUNT_PARAM = 'nova';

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
  const [openId, setOpenId] = useState<string | null>(null);

  const withProblem = accounts.filter(getAccountProblem);
  const found = (onlyProblems ? withProblem : accounts).filter(account => matchesAccount(account, search));
  const openAccount = accounts.find(({ id }) => id === openId);

  return (
    <div className="space-y-4">
      <PageActions>
        <Button size="lg" onClick={() => setParams({ [SECTION_PARAM]: 'user-management', [NEW_ACCOUNT_PARAM]: '1' })}>
          <UserPlus />
          Criar conta
        </Button>
      </PageActions>
      <p className="text-base"><strong>{accounts.length}</strong> {accounts.length === 1 ? 'conta' : 'contas'}</p>
      <SearchInput value={search} onChange={setSearch} label="Nome, e-mail, CPF ou sede" />
      {withProblem.length > 0 && (
        <Button
          variant="outline"
          aria-pressed={onlyProblems}
          className="w-full justify-between text-base md:w-auto"
          onClick={() => setOnlyProblems(!onlyProblems)}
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
          key={`${search} ${onlyProblems}`}
          pageSize={10}
          label="Contas"
          gridClassName="md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)]"
          rows={found}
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

      {openAccount && <AccountDialog account={openAccount} onClose={() => setOpenId(null)} />}
    </div>
  );
}
