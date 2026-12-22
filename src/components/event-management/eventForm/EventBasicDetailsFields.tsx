
import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EventBasicInfoFormValues } from './eventFormSchema';

interface EventBasicDetailsFieldsProps {
  register: UseFormRegister<EventBasicInfoFormValues>;
  errors: FieldErrors<EventBasicInfoFormValues>;
  handleTipoChange: (value: string) => void;
  handleStatusChange: (value: string) => void;
  statusValue: string;
  tipoValue: string;
}

export function EventBasicDetailsFields({ 
  register, 
  errors, 
  handleTipoChange,
  handleStatusChange,
  statusValue,
  tipoValue
}: EventBasicDetailsFieldsProps) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="nome">Nome</Label>
        <Input 
          id="nome" 
          {...register('nome')} 
          aria-invalid={!!errors.nome}
          className={errors.nome ? 'border-red-500' : ''}
        />
        {errors.nome && <p className="text-sm text-red-700">{errors.nome.message}</p>}
      </div>
      
      <div className="space-y-2">
        <Label htmlFor="status_evento">Situação</Label>
        <Select value={statusValue} onValueChange={handleStatusChange}>
          <SelectTrigger id="status_evento">
            <SelectValue placeholder="Selecione o status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ativo">Ativo</SelectItem>
            <SelectItem value="suspenso">Suspenso</SelectItem>
            <SelectItem value="em_teste">Em teste</SelectItem>
            <SelectItem value="encerrado">Encerrado</SelectItem>
            <SelectItem value="encerrado_oculto">Encerrado e escondido</SelectItem>
          </SelectContent>
        </Select>
      </div>
      
      <div className="space-y-2">
        <Label htmlFor="tipo">Tipo</Label>
        <Select value={tipoValue} onValueChange={handleTipoChange}>
          <SelectTrigger id="tipo">
            <SelectValue placeholder="Selecione o tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="estadual">Estadual</SelectItem>
            <SelectItem value="nacional">Nacional</SelectItem>
            <SelectItem value="internacional">Internacional</SelectItem>
            <SelectItem value="regional">Regional</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
