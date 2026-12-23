import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** O que mais se faz na tela: criar um item da lista */
export const NewButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button className="min-h-12 w-full text-base sm:w-auto" onClick={onClick}>
    <Plus />
    {label}
  </Button>
);
