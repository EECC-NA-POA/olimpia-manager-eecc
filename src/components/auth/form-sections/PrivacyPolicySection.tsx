import { useState } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { PrivacyPolicySectionModal } from '../modal-sections/PrivacyPolicySectionModal';

/** A linha inteira marca o aceite. Ler a política é outro botão. */
export const PrivacyPolicySection = ({ form }: { form: UseFormReturn<any> }) => {
  const [isReading, setIsReading] = useState(false);

  return (
    <div>
      <FormField
        control={form.control}
        name="acceptPrivacyPolicy"
        render={({ field }) => (
          <FormItem>
            <div className="flex items-center rounded-lg border border-input pl-3">
              <FormControl>
                <Checkbox className="h-6 w-6" checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
              <FormLabel className="flex min-h-12 flex-1 cursor-pointer items-center px-3 py-2 font-normal leading-snug">
                Li e aceito a política de privacidade
              </FormLabel>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
      <Button type="button" variant="link" className="min-h-12 px-0 text-base underline" onClick={() => setIsReading(true)}>
        Ler a política de privacidade
      </Button>
      {isReading && <PrivacyPolicySectionModal onClose={() => setIsReading(false)} />}
    </div>
  );
};
