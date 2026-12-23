export interface ProfileType {
  id: string;
  codigo: string;
  descricao: string | null;
}

export interface RegistrationFee {
  valor: number;
  isento: boolean;
  pix_key: string | null;
  data_limite_inscricao: string | null;
  contato_nome: string | null;
  contato_telefone: string | null;
  link_formulario: string | null;
  qr_code_image: string | null;
  /** Código "PIX Copia e Cola" */
  qr_code_codigo: string | null;
}

export interface Profile {
  id: number;
  nome: string;
  perfis_tipo: ProfileType;
  fee: RegistrationFee | null;
}
