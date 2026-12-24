import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { DoneTitle } from '@/components/ui/done-title';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { EventShareButtons } from './EventShareButtons';
import { CREATION_STEPS, type CreatedEvent } from './services/eventCreationService';
import { bit, rich, t } from '@/i18n/t';

export function EventCreated({ created: { event, missing } }: { created: CreatedEvent }) {
  const { setCurrentEventId } = useAuth();
  const navigate = useNavigate();

  const openSection = (section: string) => {
    setCurrentEventId(event.id);
    navigate(`/administration?secao=${section}`, { replace: true });
  };

  // Sem o papel de administração a pessoa não abre a tela onde completaria
  const canManage = !missing.includes(CREATION_STEPS.profiles) && !missing.includes(CREATION_STEPS.creatorRoles);
  const blockingSection = missing.includes(CREATION_STEPS.branches) ? 'branches'
    : missing.includes(CREATION_STEPS.athleteFee) ? 'profiles' : null;
  const canShare = missing.length === 0 || (canManage && !blockingSection);

  return (
    <div className="space-y-6 pt-6">
      <DoneTitle title={t('Evento criado')}><p className="break-words text-lg">{event.nome}</p></DoneTitle>

      {missing.length > 0 && (
        <div role="alert" className="space-y-2 rounded-lg bg-amber-100 p-4 text-base text-amber-950">
          <p className="font-semibold">{t('O evento existe, mas isto não foi gravado:')}</p>
          <ul className="list-disc pl-5">{missing.map(item => <li key={item}>{item}</li>)}</ul>
          <p>{canManage
            ? t('Não crie outro. Complete antes de divulgar.')
            : t('Não crie outro. Peça para quem administra o sistema completar este.')}</p>
        </div>
      )}

      <div className="space-y-3">
        {canManage && (blockingSection ? (
          <Button size="lg" className="w-full text-base" onClick={() => openSection(blockingSection)}>{t('Completar agora')}</Button>
        ) : (
          <>
            <p className="text-base">{rich`${<strong>{bit`Falta criar as modalidades.`}</strong>} Sem elas ninguém consegue competir.`}</p>
            <Button size="lg" className="w-full text-base" onClick={() => openSection('modalities')}>{t('Criar as modalidades')}</Button>
          </>
        ))}
        {canShare && (event.visibilidade_publica
          ? <EventShareButtons event={event} />
          : <p className="text-base">{t('A página está desligada. Ligue em Dados do evento quando quiser divulgar.')}</p>)}
        <Button
          size="lg"
          variant={canManage ? 'ghost' : 'default'}
          className="w-full text-base"
          onClick={() => navigate(EVENT_SELECTION_ROUTE, { replace: true })}
        >
          {t('Voltar para os eventos')}
        </Button>
      </div>
    </div>
  );
}
