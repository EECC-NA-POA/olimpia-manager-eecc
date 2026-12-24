import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { QueueNotice } from './QueueNotice';
import { t } from '@/i18n/t';

/** O que vem depois de um grupo: outro grupo ou a final */
export interface NextStep {
  title: string;
  label: string;
  onGo: () => void;
}

/** Ninguém mais para chamar: neste grupo, ou na prova toda */
export const Finished = ({ next, onClose }: { next?: NextStep; onClose: () => void }) => (
  <div className="space-y-4 py-6 text-center">
    <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
    <p className="text-xl font-bold">{next?.title ?? t('Todos já fizeram')}</p>
    {!next && <p>{t('Agora volte para a lista e confira os resultados. Até lá, o atleta vê o resultado com o aviso de que ele pode mudar.')}</p>}
    <QueueNotice className="text-left" />
    {next && <Button size="lg" className="h-14 w-full text-base" onClick={next.onGo}>{next.label}</Button>}
    <Button size="lg" variant={next ? 'outline' : 'default'} className="w-full text-base" onClick={onClose}>{t('Voltar para conferir')}</Button>
  </div>
);
