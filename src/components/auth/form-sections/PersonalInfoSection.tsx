
import React from 'react';
import { UseFormReturn } from 'react-hook-form';
import { FullNameField } from './personal-info/FullNameField';
import { BirthDateField } from './personal-info/BirthDateField';
import { DocumentFields } from './personal-info/DocumentFields';
import { GenderField } from './personal-info/GenderField';

interface PersonalInfoSectionProps {
  form: UseFormReturn<any>;
  isDependent?: boolean;
}

export const PersonalInfoSection = ({ form, isDependent = false }: PersonalInfoSectionProps) => {
  return (
    <div className="space-y-4">
      <FullNameField form={form} placeholder={isDependent ? "Nome completo da criança" : undefined} />
      <BirthDateField form={form} />
      <DocumentFields form={form} optional={isDependent} />
      <GenderField form={form} />
    </div>
  );
};
