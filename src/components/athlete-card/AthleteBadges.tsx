import { UserPlus2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AthleteManagement } from '@/lib/api';

/** Quem foi cadastrado por outra pessoa, o responsável */
export const isDependent = ({ id, usuario_registrador_id }: AthleteManagement) =>
  !!usuario_registrador_id && usuario_registrador_id !== id;

export function AthleteBadges({ athlete, isCurrentUser }: { athlete: AthleteManagement; isCurrentUser: boolean }) {
  return (
    <>
      {athlete.numero_identificador && (
        <Badge variant="outline" className="font-mono text-sm">Nº {athlete.numero_identificador}</Badge>
      )}
      {isCurrentUser && (
        <Badge variant="secondary" className="bg-olimpics-orange-primary text-foreground">Meu cadastro</Badge>
      )}
      {isDependent(athlete) && (
        <Badge variant="secondary" className="bg-blue-600 text-white hover:bg-blue-600">
          <UserPlus2 className="mr-1 h-3 w-3" />
          Dependente
        </Badge>
      )}
    </>
  );
}
