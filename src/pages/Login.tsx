import { AuthTabs } from '@/components/auth/AuthTabs';
import { PhilosopherQuotes } from '@/components/auth/PhilosopherQuotes';

const TRIGGER_CLASS =
  "text-olimpics-green-primary hover:bg-olimpics-green-primary/10 data-[state=active]:bg-olimpics-green-primary data-[state=active]:text-white";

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
      
      <div className="container relative z-10 mx-auto px-4 pb-6 pt-24 md:px-6">
        {/* Header with logos */}
        <div className="text-center mb-8">
          {/* Login page specific logos - only 2 logos */}
          <div className="flex flex-col items-center mb-8">
            <div className="flex items-center justify-center gap-4 mb-4 w-full">
              <div className="relative w-24 h-24 md:w-32 md:h-32">
                <img
                  src="/lovable-uploads/EECC_marca_portugues_cores_RGB.png"
                  alt="EECC Logo"
                  className="w-full h-full object-contain drop-shadow-xl"
                />
              </div>
              <div className="relative w-24 h-24 md:w-32 md:h-32">
                <img 
                  src="/lovable-uploads/nova_acropole_logo_redondo_verde.png"
                  alt="Nova Acrópole Logo"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-white drop-shadow-lg">
              Areté
            </h2>
          </div>
        </div>

        <AuthTabs
          className="mx-auto max-w-2xl"
          loginTriggerClassName={TRIGGER_CLASS}
          registerTriggerClassName={TRIGGER_CLASS}
          belowLogin={<PhilosopherQuotes />}
        />
      </div>
    </div>
  );
}
