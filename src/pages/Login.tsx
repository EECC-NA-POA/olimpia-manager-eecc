import { useLocation } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import novaAcropoleLogo from '@/assets/brand/nova-acropole.webp';
import torch from '@/assets/brand/torch.webp';
import { AuthTabs } from '@/components/auth/AuthTabs';
import { PhilosopherQuotes } from '@/components/auth/PhilosopherQuotes';

const TRIGGER_CLASS =
  "text-olimpics-green-primary hover:bg-olimpics-green-primary/10 data-[state=active]:bg-olimpics-green-primary data-[state=active]:text-white";

const LoginLogos = () => (
  <div className="mb-8 mt-4 flex flex-col items-center text-center">
    <div className="mb-4 flex w-full items-center justify-center gap-4">
      <img
        src={eeccLogo}
        alt="EECC Logo"
        className="h-24 w-24 object-contain drop-shadow-xl md:h-32 md:w-32"
      />
      <img
        src={novaAcropoleLogo}
        alt="Nova Acrópole Logo"
        className="h-24 w-24 object-contain md:h-32 md:w-32"
      />
    </div>
    <h2 className="text-3xl font-bold text-white drop-shadow-lg md:text-4xl">Areté</h2>
  </div>
);

export default function Login() {
  /** Evento em que a pessoa quer se inscrever */
  const eventName = (useLocation().state as { eventName?: string } | null)?.eventName;

  return (
    <div 
      className="min-h-screen relative light"
      style={{
        backgroundImage: `url(${torch})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      }}
    >
      {/* Overlay para melhor legibilidade */}
      <div className="absolute inset-0 bg-black/30"></div>
      
      <div className="container relative z-10 mx-auto px-4 pb-6 pt-20 md:px-6">
        {eventName && (
          <p className="mx-auto mb-4 max-w-2xl break-words rounded-lg bg-white px-4 py-3 text-base">
            Você está se inscrevendo em <strong>{eventName}</strong>
          </p>
        )}
        <AuthTabs
          className="mx-auto max-w-2xl"
          loginTriggerClassName={TRIGGER_CLASS}
          registerTriggerClassName={TRIGGER_CLASS}
          aboveLogin={<LoginLogos />}
          belowLogin={<PhilosopherQuotes />}
        />
      </div>
    </div>
  );
}
