import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { MessageCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { LocationSelector } from '@/components/auth/form-sections/location/LocationSelector';
import { CopyButton } from '@/components/CopyButton';
import { AnswerDialog } from '@/components/event-management/AnswerDialog';
import { Button } from '@/components/ui/button';
import { ChoiceList } from '@/components/ui/choice-list';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { useSaveMutation } from '@/hooks/useSaveMutation';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { formatDocument, formatPhone } from '@/lib/masks';
import { normalizeText } from '@/lib/text';
import { getWhatsAppUrl } from '@/lib/whatsapp';
import { type Account, changeAccountBranch, eraseAccount, getAccountProblem, removeAccountAccess } from '@/services/userManagementService';

interface AccountWindowProps {
  account: Account;
  onClose: () => void;
}

/** Tudo o que se faz com uma conta: falar com a pessoa, mudar a sede e excluir */
export function AccountDialog({ account, onClose }: AccountWindowProps) {
  const { user } = useAuth();
  const branchChange = useUrlPanel('mudar-sede');
  const [isRemoving, setIsRemoving] = useState(false);
  const problem = getAccountProblem(account);

  if (branchChange.value) return <BranchChangeDialog account={account} onClose={branchChange.close} />;
  if (isRemoving) return <RemovalDialog account={account} onBack={() => setIsRemoving(false)} onRemoved={onClose} />;

  const contacts = [
    { label: 'E-mail', value: account.email },
    { label: 'WhatsApp', value: formatPhone(account.phone) },
    { label: 'Documento', value: formatDocument(account.documentType, account.documentNumber) },
  ];

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{account.name}</DialogTitle>
          <DialogDescription className={problem ? 'font-medium text-olimpics-orange-strong' : 'sr-only'}>
            {problem ?? 'Dados da conta'}
          </DialogDescription>
        </DialogHeader>
        <dl className="min-w-0 divide-y">
          {contacts.map(({ label, value }) => value && (
            <div key={label} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-base [overflow-wrap:anywhere]">{value}</dd>
              </div>
              <CopyButton text={value} variant="ghost" className="shrink-0 px-2 text-primary">Copiar</CopyButton>
            </div>
          ))}
          {account.hasProfile && (
            <div className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <dt className="text-sm text-muted-foreground">Sede</dt>
                <dd className="break-words text-base">{account.branchName ?? 'Sem sede'}</dd>
              </div>
              <Button variant="ghost" className="shrink-0 px-2 text-primary" onClick={() => branchChange.open('1')}>Mudar</Button>
            </div>
          )}
        </dl>
        <div className="min-w-0 space-y-2">
          {account.phone && (
            <Button asChild variant="outline" className="w-full">
              <a href={getWhatsAppUrl(account.phone)} target="_blank" rel="noopener noreferrer"><MessageCircle />Chamar no WhatsApp</a>
            </Button>
          )}
          {account.id !== user?.id && (
            <Button variant="ghost" className="w-full text-destructive hover:text-destructive" onClick={() => setIsRemoving(true)}>
              Excluir a conta
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const branchSchema = z.object({
  country: z.string(),
  state: z.string().min(1, 'Escolha o estado'),
  branchId: z.string().min(1, 'Escolha a sede'),
});

function BranchChangeDialog({ account, onClose }: AccountWindowProps) {
  const { data: branches = [] } = usePublicBranches();
  const form = useForm<z.infer<typeof branchSchema>>({
    resolver: zodResolver(branchSchema),
    defaultValues: { country: 'Brasil', state: '', branchId: '' },
  });
  const newBranch = branches.find(({ id }) => id === form.watch('branchId'));
  const save = useSaveMutation<z.infer<typeof branchSchema>>({
    save: ({ branchId }) => changeAccountBranch(account.id, branchId),
    getSuccessText: () => `Sede de ${account.name} mudada`,
    errorText: 'A sede não foi mudada',
    refresh: queryClient => queryClient.invalidateQueries({ queryKey: ['accounts'] }),
  });

  return (
    <AnswerDialog
      title={`Mudar a sede de ${account.name}?`}
      hint="A sede decide em quais eventos a pessoa pode se inscrever."
      form={form}
      fields={['state', 'branchId']}
      save={save}
      saveLabel="Mudar a sede"
      onClose={onClose}
    >
      <LocationSelector form={form} />
      {newBranch && (
        <p className="text-base" aria-live="polite">
          {account.branchName ? <>Sai de <strong>{account.branchName}</strong> e vai</> : 'Vai'} para <strong>{newBranch.nome}</strong>.
        </p>
      )}
    </AnswerDialog>
  );
}

const REMOVALS = {
  access: {
    label: 'Tirar o acesso',
    hint: 'A pessoa não entra mais. Inscrições, pagamentos e notas continuam.',
    done: 'Acesso tirado',
    failed: 'O acesso não foi tirado',
    remove: removeAccountAccess,
  },
  everything: {
    label: 'Apagar tudo',
    hint: 'Some de todos os eventos, com inscrições, pagamentos e notas. Não dá para desfazer.',
    done: 'Conta apagada',
    failed: 'A conta não foi apagada',
    remove: eraseAccount,
  },
};
type Removal = keyof typeof REMOVALS;

function RemovalDialog({ account, onBack, onRemoved }: { account: Account; onBack: () => void; onRemoved: () => void }) {
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [typedName, setTypedName] = useState('');
  const firstName = account.name.split(' ')[0];
  // Sem cadastro não há histórico para guardar
  const options: Removal[] = account.hasProfile ? ['access', 'everything'] : ['everything'];

  const remove = useSaveMutation<Removal>({
    save: chosen => REMOVALS[chosen].remove(account),
    getSuccessText: chosen => `${REMOVALS[chosen].done}: ${account.name}`,
    errorText: removal ? REMOVALS[removal].failed : '',
    refresh: queryClient => queryClient.invalidateQueries({ queryKey: ['accounts'] }),
  });

  return (
    <Dialog open onOpenChange={open => { if (!open && !remove.isPending) onBack(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Excluir a conta de {account.name}</DialogTitle>
          <DialogDescription>O que você quer fazer?</DialogDescription>
        </DialogHeader>
        <ChoiceList
          label="Como excluir"
          choices={options.map(value => ({ value, label: REMOVALS[value].label, hint: REMOVALS[value].hint }))}
          value={null}
          onPick={value => { setTypedName(''); setRemoval(value); }}
        />
        <Button variant="outline" onClick={onBack}>Voltar</Button>
        {removal && (
          <ConfirmDialog
            title={removal === 'access' ? `Tirar o acesso de ${account.name}?` : `Apagar tudo de ${account.name}?`}
            description={REMOVALS[removal].hint}
            confirmLabel={REMOVALS[removal].label}
            destructive
            isSaving={remove.isPending}
            confirmDisabled={removal === 'everything' && normalizeText(typedName) !== normalizeText(firstName)}
            onConfirm={() => remove.mutate(removal, { onSuccess: onRemoved, onError: () => setRemoval(null) })}
            onClose={() => setRemoval(null)}
          >
            {removal === 'everything' && (
              <div className="space-y-2">
                <Label htmlFor="nome-para-apagar">Para confirmar, escreva <strong>{firstName}</strong></Label>
                <Input id="nome-para-apagar" autoComplete="off" value={typedName} onChange={event => setTypedName(event.target.value)} />
              </div>
            )}
          </ConfirmDialog>
        )}
      </DialogContent>
    </Dialog>
  );
}
