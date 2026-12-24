import { type ReactNode, useState } from 'react';
import { EllipsisVertical, Share, Smartphone, SquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useSingleTap } from '@/hooks/useSingleTap';
import { askToInstall, installGuide, isInstallBlocked, useCanInstall } from '@/lib/install';

const DISMISSED_KEY = 'olimpia_convite_instalar';

const STEPS = {
  apple: [
    { icon: Share, text: <>Toque em <b>Compartilhar</b>, na barra do navegador. Se não achar, toque antes nos três pontinhos.</> },
    { icon: SquarePlus, text: <>Desça a lista e toque em <b>Adicionar à Tela de Início</b>.</> },
    { icon: Smartphone, text: <>Toque em <b>Adicionar</b>. O Olímpia aparece junto dos seus aplicativos.</> },
  ],
  android: [
    { icon: EllipsisVertical, text: <>Toque no menu do navegador, os três pontinhos.</> },
    { icon: SquarePlus, text: <>Toque em <b>Instalar</b> ou em <b>Adicionar à tela inicial</b>.</> },
    { icon: Smartphone, text: <>Confirme. O Olímpia aparece junto dos seus aplicativos.</> },
  ],
};

/** Um toque instala. Onde o aparelho não tem essa pergunta, como no iPhone, abre o passo a passo. */
export function InstallApp({ children }: { children: (install: () => void) => ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const tapOnce = useSingleTap();
  if (!useCanInstall()) return null;

  return (
    <>
      {children(() => tapOnce(() => { if (!askToInstall()) setIsOpen(true); }))}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="leading-tight">Instalar no celular</DialogTitle>
            <DialogDescription className="text-base">
              {isInstallBlocked
                ? `Por aqui o celular não deixa instalar. Abra ${window.location.host} no ${installGuide === 'apple' ? 'Safari' : 'Chrome'} e volte a este botão.`
                : 'São três toques, e não ocupa quase nada.'}
            </DialogDescription>
          </DialogHeader>
          {!isInstallBlocked && (
            <ol className="space-y-3">
              {STEPS[installGuide].map(({ icon: Icon, text }, index) => (
                <li key={index} className="flex items-center gap-3 rounded-xl bg-olimpics-cream p-3 text-base leading-snug">
                  <span className="w-5 shrink-0 text-center font-display text-2xl font-bold text-olimpics-green-deep">{index + 1}</span>
                  <span className="min-w-0 flex-1">{text}</span>
                  <Icon aria-hidden className="h-7 w-7 shrink-0 text-primary" />
                </li>
              ))}
            </ol>
          )}
          <Button size="lg" onClick={() => setIsOpen(false)}>Entendi</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Convite no fim da tela inicial de quem ainda não instalou. "Agora não" vale para sempre: no Menu a opção continua. */
export function InstallInvite() {
  const [isDismissed, setIsDismissed] = useState(() => !!localStorage.getItem(DISMISSED_KEY));
  if (isDismissed) return null;

  const dismiss = () => {
    try { localStorage.setItem(DISMISSED_KEY, '1'); } catch { /* sem espaço, o convite só volta outra vez */ }
    setIsDismissed(true);
  };

  return (
    <InstallApp>
      {install => (
        <section className="mt-8 rounded-xl bg-olimpics-cream p-4 lg:hidden print:hidden">
          <div className="flex gap-3">
            <Smartphone aria-hidden className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
            <div>
              <h2 className="font-display text-xl font-semibold leading-tight text-olimpics-green-deep">Olímpia na tela do celular</h2>
              <p className="mt-1 text-base leading-snug">Abre com um toque, como os seus outros aplicativos.</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button onClick={install}>Instalar</Button>
            <Button variant="outline" onClick={dismiss}>Agora não</Button>
          </div>
        </section>
      )}
    </InstallApp>
  );
}
