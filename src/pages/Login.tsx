import { AuthTabs } from '@/components/auth/AuthTabs';
import { PhilosopherQuotes } from '@/components/auth/PhilosopherQuotes';

const TRIGGER_CLASS =
  "text-olimpics-green-primary hover:bg-olimpics-green-primary/10 data-[state=active]:bg-olimpics-green-primary data-[state=active]:text-white";

const LoginLogos = () => (
  <div className="mb-8 mt-4 flex flex-col items-center text-center">
    <div className="mb-4 flex w-full items-center justify-center gap-4">
      <img
        src="/lovable-uploads/EECC_marca_portugues_cores_RGB.png"
        alt="EECC Logo"
        className="h-24 w-24 object-contain drop-shadow-xl md:h-32 md:w-32"
      />
      <img
        src="/lovable-uploads/nova_acropole_logo_redondo_verde.png"
        alt="Nova Acrópole Logo"
        className="h-24 w-24 object-contain md:h-32 md:w-32"
      />
    </div>
    <h2 className="text-3xl font-bold text-white drop-shadow-lg md:text-4xl">Areté</h2>
  </div>
);

export default function Login() {
  return (
    <div 
      className="min-h-screen relative light"
      style={{
        backgroundImage: 'url(/lovable-uploads/0e072ceb-03f9-4f0f-a6d1-7fbea0938c7a.png)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      }}
    >
      {/* Overlay para melhor legibilidade */}
      <div className="absolute inset-0 bg-black/30"></div>
      
      <div className="container relative z-10 mx-auto px-4 pb-6 pt-20 md:px-6">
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
