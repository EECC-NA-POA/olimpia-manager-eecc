import ReactMarkdown from 'react-markdown';
import { useQuery } from '@tanstack/react-query';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { LoadingState } from '@/components/dashboard/components/LoadingState';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fetchActivePrivacyPolicy } from '@/lib/api/privacyPolicy';
import { t } from '@/i18n/t';

export const PrivacyPolicySectionModal = ({ onClose }: { onClose: () => void }) => {
  const { data: policy, isLoading, isLoadingError, refetch } = useQuery({
    queryKey: ['privacy-policy'],
    queryFn: fetchActivePrivacyPolicy,
    networkMode: 'always',
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        className="max-w-2xl"
        aria-describedby={undefined}
        onOpenAutoFocus={event => {
          // O primeiro foco cairia no botão do fim e rolaria o texto até lá
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogHeader className="text-left max-sm:pl-0">
          <DialogTitle className="text-xl">{t('Política de privacidade')}</DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <LoadingState />
        ) : isLoadingError ? (
          <ErrorState onRetry={() => refetch()} message={t('Não foi possível carregar a política')} />
        ) : policy ? (
          <div className="rich-text"><ReactMarkdown>{policy}</ReactMarkdown></div>
        ) : (
          <EmptyState title={t('A política ainda não foi publicada')} description={t('Fale com a organização.')} />
        )}
        <Button size="lg" className="min-h-12 w-full text-base" onClick={onClose}>{t('Fechar')}</Button>
      </DialogContent>
    </Dialog>
  );
};
