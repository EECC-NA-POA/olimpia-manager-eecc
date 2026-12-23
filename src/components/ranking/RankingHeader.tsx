import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** O nome da prova e a volta */
export const RankingHeader = ({ title, onBack }: { title: string; onBack: () => void }) => (
  <header>
    <Button variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={onBack}>
      <ArrowLeft className="mr-2 h-4 w-4" />
      Voltar
    </Button>
    <h1 className="break-words font-display text-[28px] font-bold leading-[30px] text-olimpics-green-deep">{title}</h1>
  </header>
);
