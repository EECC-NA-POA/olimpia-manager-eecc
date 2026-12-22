
import { User } from '@supabase/supabase-js';

export interface UserRole {
  nome: string;
  codigo: string;
  descricao: string | null;
}

export interface AuthUser extends User {
  nome_completo?: string;
  telefone?: string;
  filial_id?: string;
  confirmado?: boolean;
  papeis?: UserRole[];
  tipo_documento?: string;
  numero_documento?: string;
  genero?: string;
  is_master?: boolean;
}

export interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  /** Os papéis do evento atual ainda não chegaram */
  isProfileLoading: boolean;
  /** As tentativas de carregar os papéis falharam (ex.: sem internet) */
  profileError: boolean;
  reloadProfile: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  signUp: (email: string, password: string, userData: any) => Promise<any>;
  resendVerificationEmail: (email: string) => Promise<void>;
  currentEventId: string | null;
  setCurrentEventId: (eventId: string | null) => void;
}
