
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { MenuItem as MenuItemType } from './types';

interface MenuItemProps {
  item: MenuItemType;
  index: number;
}

export const MenuItem = ({ item, index }: MenuItemProps) => {
  const location = useLocation();

  return (
    <SidebarMenuItem key={item.path + index}>
      <SidebarMenuButton 
        asChild={!item.isAction}
        isActive={!item.isAction && location.pathname === item.path}
        tooltip={item.tooltip}
        className={`text-white/75 hover:text-white hover:bg-white/10 data-[active=true]:bg-white data-[active=true]:text-[hsl(142,72%,22%)] data-[active=true]:font-semibold data-[active=true]:shadow-sm rounded-lg transition-all duration-150 group-data-[collapsible=icon]:justify-center ${item.danger ? 'text-red-300 hover:text-red-100 hover:bg-red-500/20' : ''}`}
        onClick={item.isAction ? item.action : undefined}
      >
        {item.isAction ? (
          <div className="flex items-center">
            {item.icon}
            <span className="ml-3 group-data-[collapsible=icon]:hidden">{item.label}</span>
          </div>
        ) : (
          <Link to={item.path} className="flex items-center">
            {item.icon}
            <span className="ml-3 group-data-[collapsible=icon]:hidden">{item.label}</span>
            {!!item.badge && (
              <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-semibold text-white group-data-[collapsible=icon]:hidden">
                {item.badge > 99 ? '99+' : item.badge}
                <span className="sr-only"> não lidas</span>
              </span>
            )}
          </Link>
        )}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};
