import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, UserPlus } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { PageActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { RowList } from '@/components/ui/row-list';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { formatPhone, onlyDigits } from '@/lib/masks';
import { matchesSearch } from '@/lib/text';
import { type Account, fetchAccounts, getAccountProblem } from '@/services/userManagementService';
import { AccountDialog } from './AccountDialog';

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
  const creation = useUrlPanel(NEW_ACCOUNT_PARAM);
  const details = useUrlPanel('conta');
  const [search, setSearch] = useState('');
  const [wantsProblems, setWantsProblems] = useState(false);

  const withProblem = accounts.filter(getAccountProblem);
  // Resolvida a última, a lista volta a mostrar todas
  const onlyProblems = wantsProblems && withProblem.length > 0;
  const found = (onlyProblems ? withProblem : accounts).filter(account => matchesAccount(account, search));
  const openAccount = accounts.find(({ id }) => id === details.value);

  // Apagada: sai também do endereço
  useEffect(() => {
    if (details.value && !openAccount) details.close();
    // `details` é novo a cada desenho
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [details.value, !openAccount]);

  return (
    <div className="space-y-4">
      <PageActions>
        <Button size="lg" onClick={() => creation.open('1')}><UserPlus />Criar conta</Button>
      </PageActions>
      <div className="grid gap-3 md:flex md:items-center md:gap-4">
        <p className="text-base"><strong>{accounts.length}</strong> {accounts.length === 1 ? 'conta' : 'contas'}</p>
        <div className="md:order-last md:ml-auto md:w-80 xl:w-96">
          <SearchInput value={search} onChange={setSearch} label="Nome, e-mail, CPF ou sede" />
        </div>
        {withProblem.length > 0 && (
          <Button
            variant="outline"
            aria-pressed={onlyProblems}
            className="justify-between text-base"
            onClick={() => setWantsProblems(!onlyProblems)}
          >
            {onlyProblems
              ? 'Ver todas as contas'
              : `${withProblem.length} ${withProblem.length === 1 ? 'conta' : 'contas'} com problema`}
            <ChevronRight className="text-primary" />
          </Button>
        )}
      </div>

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
          onPick={({ id }) => details.open(id)}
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

      {openAccount && <AccountDialog account={openAccount} onClose={details.close} />}
    </div>
  );
}
