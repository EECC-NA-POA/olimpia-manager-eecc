import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { ToggleList } from '@/components/ui/choice-list';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCopyScoringModel } from '@/hooks/useScoringModels';
import { useSingleTap } from '@/hooks/useSingleTap';
import { toCopiedRows } from '@/lib/scoringModelForm';
import { getRulesKind, getSavedVenue } from '@/lib/scoringTemplates';
import { fitFormat, isSport, readGameRules } from '@/lib/sports';
import { getMaxDistance } from '@/lib/templates/attempts';
import { matchesSearch, normalizeText } from '@/lib/text';
import { guessVenue, VENUES } from '@/lib/venues';
import { isReady, type ModalityRules } from './useModalityRules';
import { bit, t } from '@/i18n/t';

const SEARCH_FROM = 6;

interface CopyRulesDialogProps {
  source: ModalityRules;
  targets: ModalityRules[];
  onClose: () => void;
}

const isSameName = (source: ModalityRules, target: ModalityRules) =>
  normalizeText(source.modality.nome) === normalizeText(target.modality.nome);

/** O lugar que a outra já tem, o que o nome dela diz ou, com o mesmo nome, o desta. O jogo leva sempre o lugar: sem ele não há quadra nem placar. */
function getTargetVenue(source: ModalityRules, target: ModalityRules) {
  const kind = getRulesKind(source.fields);
  const saved = getSavedVenue(target.fields);
  if (kind && VENUES[kind].some(({ venue }) => venue === saved)) return saved!;
  return guessVenue(target.modality.nome, kind) ?? (kind === 'games' || isSameName(source, target) ? getSavedVenue(source.fields) ?? null : null);
}

function getTargetRows(source: ModalityRules, target: ModalityRules) {
  const venue = getTargetVenue(source, target);
  const rows = toCopiedRows(source.fields, venue);
  // O que vale aqui, ajustado ao outro jogo: o que está gravado pode ser de um terceiro, copiado antes
  const game = readGameRules(source.fields);
  if (game && isSport(venue)) return rows.map(row => row.metadados?.jogo ? { ...row, metadados: { ...row.metadados, jogo: fitFormat(venue, game.format) } } : row);
  if (getRulesKind(source.fields) !== 'attempts' || venue === (getSavedVenue(source.fields) ?? null)) return rows;
  // Em outro lugar, a maior medida é outra: a do salto recusaria a marca do dardo
  const max = Number(getMaxDistance(venue));
  return rows.map(row => row.metadados?.parte ? { ...row, metadados: { ...row.metadados, max } } : row);
}

export function CopyRulesDialog({ source, targets, onClose }: CopyRulesDialogProps) {
  const [selected, setSelected] = useState(() =>
    // A mesma prova no masculino e no feminino quase sempre tem a mesma regra
    targets.filter(target => isSameName(source, target) && !isReady(target)).map(({ modalityId }) => String(modalityId))
  );
  const [search, setSearch] = useState('');
  const found = targets.filter(({ name }) => matchesSearch(name, search));
  const copy = useCopyScoringModel();
  const tapOnce = useSingleTap();
  const chosen = targets.filter(({ modalityId }) => selected.includes(String(modalityId)));
  const replaced = chosen.filter(isReady);

  return (
    <Dialog open inHistory onOpenChange={open => { if (!open && !copy.isPending) onClose(); }}>
      <DialogContent
        className="max-w-md focus:outline-none"
        // Sem isto o foco cai na busca e o teclado do celular cobre a lista
        onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}
      >
        <DialogHeader>
          <DialogTitle className="text-balance leading-snug">{t('Usar a mesma regra em outras')}</DialogTitle>
          <DialogDescription>{t`Marque onde as regras de ${source.name} também vão valer.`}</DialogDescription>
        </DialogHeader>
        {targets.length > SEARCH_FROM && <SearchInput label={t('Buscar modalidade')} value={search} onChange={setSearch} />}
        {found.length === 0 && <p className="py-4 text-center">{t('Nenhuma modalidade com este nome.')}</p>}
        <ToggleList
          label={t('Copiar para')}
          selected={selected}
          onToggle={(value, isOn) => setSelected(current => isOn ? [...current, value] : current.filter(item => item !== value))}
          options={found.map(target => ({
            value: String(target.modalityId),
            label: target.name,
            hint: isReady(target) ? t('Já tem regras') : t('Falta responder'),
          }))}
        />
        <div className="sticky -bottom-6 space-y-3 bg-background py-3">
          {replaced.length > 0 && (
            <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              {t`As regras atuais de ${replaced.map(({ name }) => name).join(', ')} serão trocadas.`}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={onClose} disabled={copy.isPending}>{t('Voltar')}</Button>
            <Button
              disabled={chosen.length === 0 || copy.isPending}
              onClick={() => tapOnce(() => copy.mutate({
                targets: chosen.map(target => ({
                  modelId: target.modelId, modalityId: target.modalityId, name: target.name, rows: getTargetRows(source, target),
                })),
              }, { onSuccess: onClose }))}
            >
              {copy.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t`Copiar${chosen.length > 0 && bit` para ${chosen.length}`}`}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
