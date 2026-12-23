
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { PageActions } from '@/components/navigation/PageHeader';
import { useModalitiesData } from './modalities/hooks/useModalitiesData';
import { useModalityMutations } from './modalities/hooks/useModalityMutations';
import { ModalityFormDialog } from './modalities/ModalityFormDialog';
import { ModalitiesTable } from './modalities/ModalitiesTable';
import { ModalitiesSearch } from './modalities/ModalitiesSearch';

export function EventModalitiesSection({ eventId }: { eventId: string | null }) {
  const { modalities, isLoading, addModality, updateModality, removeModality } = useModalitiesData(eventId);
  const { isSaving, saveModality, deleteModality } = useModalityMutations(eventId);
  
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingModality, setEditingModality] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const openAddDialog = () => {
    setEditingModality(null);
    setIsDialogOpen(true);
  };

  const openEditDialog = (modality) => {
    setEditingModality(modality);
    setIsDialogOpen(true);
  };

  const handleSave = async (modalityData) => {
    const success = await saveModality(
      modalityData, 
      editingModality?.id || null,
      editingModality ? updateModality : addModality
    );
    return success;
  };

  const handleDelete = async (id) => {
    await deleteModality(id, () => removeModality(id));
  };

  const filteredModalities = modalities.filter(item => 
    item.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.grupo?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) {
    return <LoadingState />;
  }

  return (
    <>
      <PageActions>
        <Button size="lg" onClick={openAddDialog}>
          <Plus />
          Nova modalidade
        </Button>
      </PageActions>

      <div className="space-y-3 sm:space-y-4">
        <div className="max-w-md">
          <ModalitiesSearch searchTerm={searchTerm} onSearchChange={setSearchTerm} />
        </div>
        <div className="overflow-x-auto">
          <ModalitiesTable modalities={filteredModalities} onEdit={openEditDialog} onDelete={handleDelete} />
        </div>
      </div>

      <ModalityFormDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={handleSave}
        editingModality={editingModality}
        isSaving={isSaving}
      />
    </>
  );
}
