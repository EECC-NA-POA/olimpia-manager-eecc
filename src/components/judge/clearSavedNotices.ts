import { toast } from 'sonner';

/** No celular, "Nota de Ana salva" ficaria por cima do nome de quem o juiz abre em seguida. O aviso de erro continua. */
export const clearSavedNotices = () => toast.getHistory().forEach(notice => {
  if ('type' in notice && notice.type === 'success') toast.dismiss(notice.id);
});
