import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { EventInfo } from '@/lib/eventInfo';

const NO_BRANCH = 'none';

interface EventInfoFieldsProps {
  info: EventInfo;
  onChange: (info: EventInfo) => void;
  branchNames: string[];
}

/** Onde é, quem organiza e com quem falar: o que aparece na página pública do evento */
export function EventInfoFields({ info, onChange, branchNames }: EventInfoFieldsProps) {
  const change = (changes: Partial<EventInfo>) => onChange({ ...info, ...changes });
  // A sede gravada pode ter mudado de nome depois
  const options = [...new Set([info.hostBranch, ...branchNames])].filter(Boolean);

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="info-place">Local</Label>
        <Input id="info-place" value={info.place} onChange={event => change({ place: event.target.value })} placeholder="Ginásio Municipal" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="info-address">Endereço</Label>
        <Input id="info-address" value={info.address} onChange={event => change({ address: event.target.value })} placeholder="Rua, número e bairro" />
        <p className="text-sm text-muted-foreground">Com ele, o mapa da página abre no lugar certo.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="info-branch">Sede que organiza</Label>
        <Select value={info.hostBranch || NO_BRANCH} onValueChange={value => change({ hostBranch: value === NO_BRANCH ? '' : value })}>
          <SelectTrigger id="info-branch"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_BRANCH}>Não mostrar</SelectItem>
            {options.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="info-contact">Contato para dúvidas</Label>
        <Input id="info-contact" value={info.contact} onChange={event => change({ contact: event.target.value })} placeholder="Secretaria, (51) 3333-4444" />
        <p className="text-sm text-muted-foreground">Qualquer pessoa vê, mesmo sem conta.</p>
      </div>
    </>
  );
}
