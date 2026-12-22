
import React from 'react';
import { DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AthleteInfoGrid } from './AthleteInfoGrid';
import { ModalitiesTable } from './ModalitiesTable';
import { AthleteBadges } from './AthleteBadges';
import { PaymentStatusControls } from './PaymentStatusControls';
import { AthleteModality } from '@/lib/api';
import CopyableCode from '@/components/CopyableCode';

interface AthleteDialogContentProps {
  nome: string;
  numeroIdentificador?: string;
  isDependent: boolean;
  isExempt: boolean;
  email: string | null;
  telefone: string;
  filialNome: string;
  tipoDocumento: string;
  numeroDocumento: string;
  genero: string;
  onWhatsAppClick: (phone: string) => void;
  registradorInfo: any;
  onPaymentStatusChange?: (status: string) => void;
  paymentControlProps?: {
    value: string;
    disabled: boolean;
    isUpdating: boolean;
    onInputChange: (value: string) => void;
    onSave: () => void;
    onBlur: () => void;
    currentStatus?: string;
  };
  modalitiesProps?: {
    modalidades: AthleteModality[];
    justifications: Record<string, string>;
    isUpdating: Record<string, boolean>;
    modalityStatuses: Record<string, string>;
    getStatusBadgeStyle: (status: string) => string;
    onJustificationChange: (modalityId: string, value: string) => void;
    onStatusChange: (modalityId: string, status: string) => void;
  };
  feeInfo?: {
    valor: number;
    isento: boolean;
    pix_key: string | null;
    qr_code_image: string | null;
    qr_code_codigo: string | null;
    perfil: {
      id: number;
      nome: string;
    } | null;
  };
  readOnly?: boolean;
}
export const AthleteDialogContent: React.FC<AthleteDialogContentProps> = ({
  nome,
  numeroIdentificador,
  isDependent,
  isExempt,
  email,
  telefone,
  filialNome,
  tipoDocumento,
  numeroDocumento,
  genero,
  onWhatsAppClick,
  registradorInfo,
  onPaymentStatusChange,
  paymentControlProps,
  modalitiesProps,
  feeInfo,
  readOnly
}) => {
  const hasModalities = modalitiesProps?.modalidades.length > 0;

  return (
    <>
      <DialogHeader className="text-left max-sm:px-0">
        <DialogTitle className="flex flex-wrap items-center gap-2 pr-6 text-xl md:text-2xl">
          {nome}
          <AthleteBadges
            numeroIdentificador={numeroIdentificador}
            isDependent={isDependent}
            isExempt={isExempt}
          />
        </DialogTitle>
        <DialogDescription className="space-y-4">
          <div className="space-y-4 rounded-lg bg-muted/50 p-3 text-left sm:p-4">
            <AthleteInfoGrid
              email={email}
              telefone={telefone}
              filialNome={filialNome}
              tipoDocumento={tipoDocumento}
              numeroDocumento={numeroDocumento}
              genero={genero}
              onWhatsAppClick={onWhatsAppClick}
              registradorInfo={registradorInfo}
              hasRegistrador={isDependent}
              showRegistradorEmail={true}
            />
            {onPaymentStatusChange && paymentControlProps && (
              <div className="pt-4 border-t border-gray-200">
                <PaymentStatusControls
                  onPaymentStatusChange={onPaymentStatusChange}
                  readOnly={readOnly}
                  {...paymentControlProps}
                />
              </div>
            )}
            {feeInfo && (
              <div className="pt-4 border-t border-gray-200">
                <h4 className="text-sm font-semibold mb-3">Informações da Taxa de Inscrição</h4>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Perfil:</span>
                      <p className="font-medium">{feeInfo.perfil?.nome || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Valor:</span>
                      <p className="font-medium">
                        {feeInfo.isento ? 'Isento' : `R$ ${feeInfo.valor.toFixed(2)}`}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogDescription>
      </DialogHeader>

      {hasModalities && modalitiesProps && (
        <div className="w-full md:h-[50vh] md:overflow-auto md:rounded-md md:border md:p-4">
          <ModalitiesTable {...modalitiesProps} readOnly={readOnly} />
        </div>
      )}
    </>
  );
};
