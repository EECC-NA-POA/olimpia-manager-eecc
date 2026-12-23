import { FormField, FormItem, FormLabel, FormControl, FormDescription, FormMessage } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MaskedInput } from "@/components/ui/masked-input";
import { cleanDocument, maskCpf } from '@/lib/masks';
import { UseFormReturn } from 'react-hook-form';
import { formRow, formColumn } from '@/lib/utils/form-layout';

interface DocumentFieldsProps {
  form: UseFormReturn<any>;
  /** Criança pode ainda não ter documento */
  optional?: boolean;
  /** Pede só o CPF, com um botão para usar outro documento */
  cpfFirst?: boolean;
}

export const DocumentFields = ({ form, optional = false, cpfFirst = false }: DocumentFieldsProps) => {
  const tipoDocumento = form.watch('tipo_documento');

  const showsOnlyCpf = cpfFirst && tipoDocumento === 'CPF';

  const handleDocTypeChange = (value: string) => {
    form.setValue('tipo_documento', value);
    form.setValue('numero_documento', '');
    form.clearErrors('numero_documento');
  };

  return (
    <div className={formRow}>
      {!showsOnlyCpf && <FormField
        control={form.control}
        name="tipo_documento"
        render={({ field }) => (
          <FormItem className={formColumn}>
            <FormLabel className="text-gray-700">Tipo de documento</FormLabel>
            <Select
              onValueChange={handleDocTypeChange}
              value={field.value || 'CPF'}
            >
              <FormControl>
                <SelectTrigger className="bg-white text-gray-900">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
              </FormControl>
              <SelectContent className="bg-white">
                <SelectItem value="CPF">CPF</SelectItem>
                <SelectItem value="PASSAPORTE">Passaporte</SelectItem>
                <SelectItem value="OUTRO">Outro</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />}

      <FormField
        control={form.control}
        name="numero_documento"
        render={({ field }) => (
          <FormItem className={formColumn}>
            <FormLabel className="text-gray-700">
              {showsOnlyCpf ? 'CPF' : tipoDocumento === 'PASSAPORTE' ? 'Número do passaporte' : 'Número do documento'}
              {optional && ' (se tiver)'}
            </FormLabel>
            <FormControl>
              {tipoDocumento === 'CPF' ? (
                <MaskedInput
                  {...field}
                  mask={maskCpf}
                  onValueChange={field.onChange}
                  placeholder="000.000.000-00"
                  className="bg-white text-gray-900"
                />
              ) : (
                <Input
                  {...field}
                  placeholder={tipoDocumento === 'PASSAPORTE' ? 'A12345678' : 'Número do documento'}
                  className="bg-white uppercase text-gray-900 placeholder:normal-case"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  // Só ao sair do campo: mudado durante a digitação, o teclado do Android repete as letras
                  onBlur={event => { field.onChange(cleanDocument(tipoDocumento, event.target.value)); field.onBlur(); }}
                />
              )}
            </FormControl>
            {tipoDocumento === 'OUTRO' && <FormDescription className="text-gray-700">Até 11 letras e números, sem pontos.</FormDescription>}
            <FormMessage />
            {showsOnlyCpf && (
              <Button
                type="button"
                variant="link"
                className="min-h-12 self-start px-0 text-base underline"
                onClick={() => handleDocTypeChange('PASSAPORTE')}
              >
                {optional ? 'Usar outro documento' : 'Não tenho CPF'}
              </Button>
            )}
          </FormItem>
        )}
      />
    </div>
  );
};
