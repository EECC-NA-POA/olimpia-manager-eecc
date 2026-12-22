import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { BranchOption } from '@/hooks/useBranchOptions';

interface BranchSelectProps {
  branches: BranchOption[];
  value: string | null;
  onChange: (branchId: string) => void;
}

export function BranchSelect({ branches, value, onChange }: BranchSelectProps) {
  const id = useId();

  return (
    <div className="max-w-md space-y-2">
      <Label htmlFor={id}>Sede</Label>
      <Select value={value ?? ''} onValueChange={onChange}>
        <SelectTrigger id={id}><SelectValue placeholder="Escolha a sede" /></SelectTrigger>
        <SelectContent>
          {branches.map(branch => (
            <SelectItem key={branch.id} value={branch.id}>{branch.nome}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
