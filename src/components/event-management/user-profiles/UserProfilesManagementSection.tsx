import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Users, AlertCircle } from 'lucide-react';
import { LoadingImage } from '@/components/ui/loading-image';
import { useUserProfilesAlternative } from '@/hooks/useUserProfilesAlternative';
import { UserProfilesTable } from './UserProfilesTable';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface UserProfilesManagementSectionProps {
  eventId: string;
}

export function UserProfilesManagementSection({ eventId }: UserProfilesManagementSectionProps) {
  console.log('=== UserProfilesManagementSection renderizando com eventId:', eventId);
  
  const { data: userProfiles = [], isLoading, error } = useUserProfilesAlternative(eventId);

  console.log('UserProfiles data:', userProfiles);
  console.log('IsLoading:', isLoading);
  console.log('Error:', error);

  if (!eventId) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-center text-muted-foreground">
            Nenhum evento selecionado.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <LoadingImage text="Carregando usuários..." />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Erro ao carregar usuários: {error.message}
        </AlertDescription>
      </Alert>
    );
  }

  if (userProfiles.length === 0) {
    return (
      <div className="text-center p-8">
        <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold mb-2">Nenhum usuário encontrado</h3>
        <p className="text-muted-foreground">
          Não há usuários inscritos neste evento ainda.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p>{userProfiles.length === 1 ? '1 pessoa neste evento' : `${userProfiles.length} pessoas neste evento`}</p>
      <UserProfilesTable userProfiles={userProfiles} eventId={eventId} />
    </div>
  );
}
