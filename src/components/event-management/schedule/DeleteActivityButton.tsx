import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const DeleteActivityButton = ({ disabled, onClick }: { disabled: boolean; onClick: () => void }) => (
  <Button type="button" variant="ghost" className="w-full text-base text-red-700 hover:bg-red-50 hover:text-red-700 md:w-auto" disabled={disabled} onClick={onClick}>
    <Trash2 />
    Excluir atividade
  </Button>
);
