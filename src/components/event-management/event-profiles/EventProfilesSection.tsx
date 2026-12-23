
import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { LoadingImage } from '@/components/ui/loading-image';
import { PageActions } from '@/components/navigation/PageHeader';
import { useProfileTypes, useEventProfiles } from './hooks/useProfilesData';
import { useCreateUpdateProfile, useDeleteProfile, ProfileFormValues } from './hooks/useProfileMutations';
import { ProfilesTable } from './components/ProfilesTable';
import { EmptyProfilesState } from './components/EmptyProfilesState';
import { ProfileFormDialog } from './components/ProfileFormDialog';
import { EventProfilesSectionProps, Profile } from './types';

export function EventProfilesSection({ eventId }: EventProfilesSectionProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);

  const { data: profileTypes = [] } = useProfileTypes();
  const { data: profiles = [], isLoading } = useEventProfiles(eventId);
  
  const createUpdateProfileMutation = useCreateUpdateProfile(eventId, editingProfile);
  const deleteProfileMutation = useDeleteProfile(eventId);

  const handleEditProfile = (profile: Profile) => {
    setEditingProfile(profile);
    setIsDialogOpen(true);
  };

  const handleNewProfile = () => {
    setEditingProfile(null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingProfile(null);
  };

  const onSubmit = (data: ProfileFormValues) => {
    createUpdateProfileMutation.mutate(data, {
      onSuccess: () => {
        handleCloseDialog();
      }
    });
  };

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

  console.log('Rendering profiles section with profiles:', profiles);
  console.log('Is loading:', isLoading);

  return (
    <>
      <PageActions>
        <Button size="lg" onClick={handleNewProfile}>
          <Plus />
          Novo perfil
        </Button>
      </PageActions>

      {isLoading ? (
        <div className="flex justify-center p-8">
          <LoadingImage size="sm" />
        </div>
      ) : profiles.length === 0 ? (
        <EmptyProfilesState onCreateProfile={handleNewProfile} />
      ) : (
        <ProfilesTable
          profiles={profiles}
          onEditProfile={handleEditProfile}
          onDeleteProfile={(profileId) => deleteProfileMutation.mutate(profileId)}
          isDeleting={deleteProfileMutation.isPending}
        />
      )}

      <ProfileFormDialog
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        editingProfile={editingProfile}
        profileTypes={profileTypes}
        onSubmit={onSubmit}
        isSubmitting={createUpdateProfileMutation.isPending}
      />
    </>
  );
}
