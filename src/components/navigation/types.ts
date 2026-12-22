
export interface MenuItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  tooltip: string;
  isAction?: boolean;
  action?: () => void;
  /** Ação que merece destaque em vermelho (Sair) */
  danger?: boolean;
  /** Quantidade em destaque ao lado do nome (ex.: não lidas) */
  badge?: number;
}

export interface MenuItemsProps {
  onLogout: () => void;
  userId: string;
}
