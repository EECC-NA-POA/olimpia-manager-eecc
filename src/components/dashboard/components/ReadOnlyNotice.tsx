import { t } from '@/i18n/t';

export const ReadOnlyNotice = () => (
  <p className="rounded-lg bg-muted p-3 text-sm">{t('Este evento está fechado para mudanças. Aqui você só consulta.')}</p>
);
