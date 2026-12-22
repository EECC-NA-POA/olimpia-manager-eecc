
import React, { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { LogOut, MapPin } from "lucide-react";
import { LocationSelector } from "./form-sections/location/LocationSelector";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form } from "@/components/ui/form";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { SubmitButton } from "./modal-sections/SubmitButton";

interface WelcomePolicyBranchModalProps {
  onSignOut: () => void;
  onComplete: () => void;
}

// Schema for the form validation
const branchSelectionSchema = z.object({
  state: z.string().min(1, "Por favor, selecione um estado"),
  branchId: z.string().min(1, "Por favor, selecione uma sede"),
});

export const WelcomePolicyBranchModal = ({
  onSignOut,
  onComplete
}: WelcomePolicyBranchModalProps) => {
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const form = useForm({
    resolver: zodResolver(branchSelectionSchema),
    defaultValues: {
      state: "",
      branchId: "",
    },
  });

  const handleSubmit = async (data: z.infer<typeof branchSelectionSchema>) => {
    try {
      setIsSubmitting(true);
      
      const { error } = await supabase
        .from('usuarios')
        .update({ filial_id: data.branchId })
        .eq('id', user?.id);

      if (error) {
        console.error('Error updating user branch:', error);
        toast.error("Erro ao salvar informações da sede");
        return;
      }
      
      toast.success("Preferências salvas com sucesso!");
      onComplete();
      
    } catch (error) {
      console.error('Error in form submission:', error);
      toast.error("Ocorreu um erro ao salvar suas preferências");
    } finally {
      setIsSubmitting(false);
    }
  };
  

  return (
    // AlertDialog: tocar fora não fecha. Antes, um toque sem querer saía da conta.
    <AlertDialog open>
      <AlertDialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md md:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl flex justify-center items-center mb-2">
            Bem-vindo(a)
          </AlertDialogTitle>
          <AlertDialogDescription>
            Para continuar, precisamos que você selecione seu estado e sede.
          </AlertDialogDescription>
        </AlertDialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <div className="p-4 bg-muted/50 rounded-md">
              <div className="flex items-center gap-2 mb-3">
                <MapPin className="h-5 w-5 text-olimpics-green-primary" />
                <h3 className="font-medium">Sua sede</h3>
              </div>
              <LocationSelector form={form} disabled={false} />
            </div>
            
            <div className="space-y-2">
              <SubmitButton isSubmitting={isSubmitting} />
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                disabled={isSubmitting}
                onClick={onSignOut}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sair da conta
              </Button>
            </div>
          </form>
        </Form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
