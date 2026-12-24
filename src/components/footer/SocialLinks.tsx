
import { Github, Instagram, Linkedin, Mail, MessageCircle } from "lucide-react";
import { t } from '@/i18n/t';

export const socialLinks = [
  {
    icon: <Linkedin className="w-4 h-4" />,
    href: "https://www.linkedin.com/in/olimarteixeiraborges/",
    label: t('LinkedIn'),
  },
  {
    icon: <Github className="w-4 h-4" />,
    href: "https://github.com/olimarborges",
    label: t('GitHub'),
  },
  {
    icon: <Instagram className="w-4 h-4" />,
    href: "https://www.instagram.com/olimarbjunior/",
    label: t('Instagram'),
  },
  {
    icon: <Mail className="w-4 h-4" />,
    href: "mailto:olimarbjunior@gmail.com",
    label: t('E-mail'),
  },
  {
    icon: <MessageCircle className="w-4 h-4" />,
    href: "https://wa.me/5551984294328",
    label: t('WhatsApp'),
  },
];

const SocialLinks = () => {
  return (
    <div className="flex gap-2">
      {socialLinks.map((link) => (
        <a
          key={link.label}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[var(--tap)] min-w-[var(--tap)] items-center justify-center text-gray-500 hover:text-olimpics-green-primary transition-colors"
          title={link.label}
          aria-label={link.label}
        >
          {link.icon}
        </a>
      ))}
    </div>
  );
};

export default SocialLinks;
