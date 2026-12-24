import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useSaveScoringModel } from '@/hooks/useScoringModels';
import { changeResultType, createField, type FormField, getFieldError, getLanesError, type ModelForm, type ResultType, toForm, toRows } from '@/lib/scoringModelForm';
import { scrollToFirstError } from '@/lib/utils/scrollToFirstError';
import { FieldCard } from './FieldCard';
import type { ModalityRules } from './useModalityRules';
import { bit, rich, t } from '@/i18n/t';

interface SwitchRowProps {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function SwitchRow({ label, hint, checked, onChange }: SwitchRowProps) {
  const id = useId();
  return (
    <div className="flex min-h-[var(--tap-field)] items-center justify-between gap-4">
      <div>
        <Label htmlFor={id}>{label}</Label>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-4 rounded-xl border p-4">
    <h3 className="font-semibold">{title}</h3>
    {children}
  </section>
);

interface ScoringRulesDialogProps {
  rules: ModalityRules;
  /** O voltar do celular já a tirou do endereço: falta só responder se sai sem salvar */
  isGone: boolean;
  onUnsaved: (isUnsaved: boolean) => void;
  onStay: () => void;
  onClose: () => void;
  onSaved: () => void;
}

/** Ajuste campo por campo, para o que as perguntas não cobrem */
export function ScoringRulesDialog({ rules, isGone, onUnsaved, onStay, onClose, onSaved }: ScoringRulesDialogProps) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [initial] = useState(() => toForm(rules.fields));
  const [form, setForm] = useState<ModelForm>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const save = useSaveScoringModel();
  const isUnsaved = form !== initial && (save.isIdle || save.isError);
  useEffect(() => onUnsaved(isUnsaved), [isUnsaved, onUnsaved]);

  const update = (changes: Partial<ModelForm>) => setForm(current => ({ ...current, ...changes }));
  const updateField = (uid: string, changes: Partial<FormField>) =>
    setForm(current => ({ ...current, fields: current.fields.map(field => field.uid === uid ? { ...field, ...changes } : field) }));
  const moveField = (index: number, step: number) => setForm(current => {
    const fields = [...current.fields];
    [fields[index], fields[index + step]] = [fields[index + step], fields[index]];
    return { ...current, fields };
  });

  const lanesError = getLanesError(form);
  const handleClose = () => {
    if (form !== initial) setIsLeaving(true);
    else onClose();
  };
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (save.isPending) return;
    if (lanesError || form.fields.some(field => getFieldError(form, field))) {
      setShowErrors(true);
      scrollToFirstError(formRef.current);
      return;
    }
    save.mutate({ modelId: rules.modelId, modalityId: rules.modalityId, rows: toRows(form, rules.fields) }, { onSuccess: onSaved });
  };

  return (
    <>
      <Dialog open inHistory onOpenChange={open => { if (!open) handleClose(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="break-words leading-snug">{rules.name}</DialogTitle>
            <DialogDescription>{t('O que o juiz preenche e quem ganha.')}</DialogDescription>
          </DialogHeader>

          <form ref={formRef} noValidate onSubmit={handleSubmit} className="space-y-5">
            <Group title={t('Resultado')}>
              <div className="space-y-2">
                <Label htmlFor={`${id}-type`}>{t('Como a prova é medida')}</Label>
                <Select value={form.resultType} onValueChange={value => setForm(changeResultType(form, value as ResultType))}>
                  <SelectTrigger id={`${id}-type`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tempo">{t('Tempo (o menor ganha)')}</SelectItem>
                    <SelectItem value="distancia">{t('Distância (a maior ganha)')}</SelectItem>
                    <SelectItem value="pontos">{t('Pontos')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.resultType === 'pontos' && (
                <div className="space-y-2">
                  <Label htmlFor={`${id}-order`}>{t('Quem ganha')}</Label>
                  <Select value={form.lowerWins ? 'menor' : 'maior'} onValueChange={value => update({ lowerWins: value === 'menor' })}>
                    <SelectTrigger id={`${id}-order`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="maior">{t('Quem faz mais pontos')}</SelectItem>
                      <SelectItem value="menor">{t('Quem faz menos pontos')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </Group>

            <Group title={t('Baterias')}>
              <SwitchRow
                label={t('Dividir em baterias')}
                hint={t('Cada pessoa ou equipe recebe uma nota em cada bateria que disputar.')}
                checked={form.usesHeats}
                onChange={usesHeats => update({ usesHeats })}
              />
              {form.usesHeats && (
                <>
                  <SwitchRow label={t('Tem bateria final')} hint={t('Uma bateria a mais, para decidir os vencedores.')} checked={form.allowsFinal} onChange={allowsFinal => update({ allowsFinal })} />
                  <div className="space-y-2">
                    <Label htmlFor={`${id}-lanes`}>{rich`Quantas raias ${<span className="font-normal text-muted-foreground">{bit`(opcional)`}</span>}`}</Label>
                    <Input
                      id={`${id}-lanes`}
                      inputMode="numeric"
                      autoComplete="off"
                      value={form.lanes}
                      onChange={event => update({ lanes: event.target.value })}
                      aria-invalid={showErrors && !!lanesError}
                    />
                    {showErrors && lanesError && <p role="alert" className="text-sm text-red-700">{lanesError}</p>}
                  </div>
                </>
              )}
            </Group>

            <Group title={t('O que o juiz preenche')}>
              <ul className="space-y-4">
                {form.fields.map((field, index) => (
                  <FieldCard
                    key={field.uid}
                    form={form}
                    field={field}
                    error={showErrors ? getFieldError(form, field) : null}
                    onChange={changes => updateField(field.uid, changes)}
                    onMoveUp={index > 0 ? () => moveField(index, -1) : undefined}
                    onMoveDown={index < form.fields.length - 1 ? () => moveField(index, 1) : undefined}
                    onRemove={field.uid === form.mainUid ? undefined : () => update({ fields: form.fields.filter(({ uid }) => uid !== field.uid) })}
                  />
                ))}
              </ul>
              <Button type="button" variant="outline" className="w-full border-dashed" onClick={() => update({ fields: [...form.fields, createField()] })}>
                <Plus className="mr-2 h-4 w-4" />
                {t('Adicionar campo')}
              </Button>
            </Group>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>{t('Voltar')}</Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('Salvar regras')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {(isLeaving || isGone) && (
        <ConfirmDialog
          title={t('Sair sem salvar?')}
          description={t('O que você mudou nas regras será perdido.')}
          confirmLabel={t('Sair sem salvar')}
          cancelLabel={t('Continuar')}
          destructive
          onConfirm={onClose}
          onClose={() => { setIsLeaving(false); if (isGone) onStay(); }}
        />
      )}
    </>
  );
}
