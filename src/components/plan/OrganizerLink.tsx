import { Link } from 'react-router-dom';
import { SECTION_PARAM } from '@/components/navigation/tasks';
import { Button, type ButtonProps } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { AREAS, canAccessArea } from '@/lib/access/roles';

interface OrganizerLinkProps extends ButtonProps {
  section: string;
  /** O resto do endereço, como a modalidade aberta */
  params?: Record<string, string>;
}

/** Botão para uma seção da organização. Só aparece para quem pode abrir. */
export function OrganizerLink({ section, params, children, ...props }: OrganizerLinkProps) {
  const { user } = useAuth();
  if (!canAccessArea(user, 'organizador')) return null;
  return (
    <Button asChild {...props}>
      <Link to={`${AREAS.organizador.path}?${new URLSearchParams({ [SECTION_PARAM]: section, ...params })}`}>{children}</Link>
    </Button>
  );
}
