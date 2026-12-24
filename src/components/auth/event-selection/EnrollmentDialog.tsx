import { useState } from "react";
import { Eye, Trophy, type LucideIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import { QuestionDialog } from "@/components/ui/question-dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { PerfilTipo } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { formatToCurrency } from "@/utils/formatters";
import { FormAlert } from "../FormAlert";
import type { EnrollmentOption } from "./useEventQuery";
import { t } from '@/i18n/t';

interface EnrollmentDialogProps {
  eventName: string;
  options: EnrollmentOption[];
  onConfirm: (option: EnrollmentOption) => Promise<void>;
  onClose: () => void;
}

const OPTION_TEXT: Record<PerfilTipo, { title: string; description: string; icon: LucideIcon }> = {
  ATL: { title: t('Quero competir'), description: t('Atleta: participa das modalidades.'), icon: Trophy },
  PGR: { title: t('Vou assistir'), description: t('Público Geral: acompanha o evento, sem competir.'), icon: Eye },
};

export const EnrollmentDialog = ({ eventName, options, onConfirm, onClose }: EnrollmentDialogProps) => {
  // Com uma opção só não há o que escolher; com duas, a pessoa escolhe de propósito
  const [selected, setSelected] = useState<PerfilTipo | ''>(options.length === 1 ? options[0].codigo : '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    const option = options.find(({ codigo }) => codigo === selected);
    if (!option) {
      setError(t('Escolha como você vai participar.'));
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(option);
    } catch (registrationError) {
      console.error('Erro ao inscrever no evento:', registrationError);
      setError(t('Não foi possível fazer a inscrição. Verifique sua internet e tente de novo.'));
      setIsSubmitting(false);
    }
  };

  return (
    <QuestionDialog
      title={t('Como você vai participar?')}
      description={eventName}
      isSaving={isSubmitting}
      submitLabel={isSubmitting ? t('Inscrevendo...') : t('Confirmar inscrição')}
      onSubmit={handleConfirm}
      onClose={onClose}
    >
      <RadioGroup
        value={selected}
        onValueChange={value => { setSelected(value as PerfilTipo); setError(null); }}
        disabled={isSubmitting}
        aria-label={t('Como você vai participar?')}
        className="gap-3"
      >
        {options.map(({ codigo, valor }) => {
          const { title, description, icon: Icon } = OPTION_TEXT[codigo];
          return (
            <Label
              key={codigo}
              htmlFor={`participacao-${codigo}`}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 font-normal leading-normal",
                selected === codigo ? "border-primary bg-primary/5" : "border-input"
              )}
            >
              <RadioGroupItem value={codigo} id={`participacao-${codigo}`} className="mt-0.5" />
              <span className="min-w-0 flex-1 space-y-1">
                <span className="flex items-center gap-2 text-base font-semibold text-foreground">
                  <Icon className="h-5 w-5 shrink-0 text-primary" />
                  {title}
                </span>
                <span className="block text-sm text-muted-foreground">{description}</span>
                <span className="block text-base font-semibold text-foreground">
                  {valor > 0 ? t`Taxa: ${formatToCurrency(valor)}` : t('Gratuito')}
                </span>
              </span>
            </Label>
          );
        })}
      </RadioGroup>

      <p className="text-sm text-muted-foreground">{t('Vai inscrever uma criança? Escolha como você vai participar. A dela você faz depois.')}</p>

      {error && <FormAlert message={error} />}
    </QuestionDialog>
  );
};
