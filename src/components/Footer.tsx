import SocialLinks from './footer/SocialLinks';
import { VersionBadge } from './VersionBadge';

export const Footer = () => (
  <footer className="hidden w-full border-t px-4 py-4 md:block">
    <div className="container mx-auto flex items-center justify-between">
      <div className="flex items-center gap-4">
        <span className="text-xs text-gray-500">Desenvolvido por: Olimar Teixeira Borges</span>
        <VersionBadge />
      </div>
      <SocialLinks />
    </div>
  </footer>
);
