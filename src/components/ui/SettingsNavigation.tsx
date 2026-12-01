'use client';

import { usePathname } from 'next/navigation';
import { Buildings as Building2, Image as ImageIcon, Drop as Droplet, FileText, Bell, Plug as Plug2, Shield } from "@phosphor-icons/react";

interface SettingsNavigationItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  description: string;
}

const navigationItems: SettingsNavigationItem[] = [
  {
    id: 'workspace-business',
    label: 'Workspace & Business',
    icon: <Building2 className="h-4 w-4" />,
    description: 'Business name, KRA PIN, VAT, currency, tax defaults',
  },
  {
    id: 'gallery-delivery',
    label: 'Gallery Delivery',
    icon: <ImageIcon className="h-4 w-4" />,
    description: 'Default selection limits, expiration, download settings',
  },
  {
    id: 'watermarks',
    label: 'Watermarks',
    icon: <Droplet className="h-4 w-4" />,
    description: 'Text, image, opacity, position, presets',
  },
  {
    id: 'documents-communication',
    label: 'Documents & Communication',
    icon: <FileText className="h-4 w-4" />,
    description: 'Email templates, document numbering, communication defaults',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    icon: <Bell className="h-4 w-4" />,
    description: 'Event preferences, email and in-app channels',
  },
  {
    id: 'integrations',
    label: 'Integrations',
    icon: <Plug2 className="h-4 w-4" />,
    description: 'Connected services, storage, API access',
  },
  {
    id: 'security',
    label: 'Security',
    icon: <Shield className="h-4 w-4" />,
    description: 'Passkeys, sessions, two-factor authentication',
  },
];

interface SettingsNavigationProps {
  activeSection: string;
  onSectionChange: (sectionId: string) => void;
}

export function SettingsNavigation({ activeSection, onSectionChange }: SettingsNavigationProps) {
  return (
    <nav
      className="hidden lg:block w-64 flex-shrink-0"
      aria-label="Settings sections"
    >
      <div className="sticky top-24">
        <ul className="admin-settings-section-tabs admin-settings-section-tabs-vertical" role="tablist" aria-label="Settings sections">
          {navigationItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSectionChange(item.id)}
                  role="tab"
                  aria-selected={isActive}
                  className={`admin-settings-section-tab admin-settings-section-tab-vertical ${isActive ? 'is-active' : ''}`}
                  aria-label={isActive ? `${item.label} (current)` : item.label}
                >
                  <span className="flex-shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`font-medium truncate ${isActive ? '' : ''}`}>
                      {item.label}
                    </p>
                    <p className="text-[11px] truncate text-muted-foreground/70">
                      {item.description}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

interface MobileSettingsTabsProps {
  activeSection: string;
  onSectionChange: (sectionId: string) => void;
}

export function MobileSettingsTabs({ activeSection, onSectionChange }: MobileSettingsTabsProps) {
  return (
    <div className="lg:hidden mb-6">
      <div className="admin-settings-section-tabs flex gap-1 overflow-x-auto scrollbar-hide" role="tablist" aria-label="Settings sections">
        {navigationItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSectionChange(item.id)}
              className={`admin-settings-section-tab flex-shrink-0 flex items-center gap-2 whitespace-nowrap ${isActive ? 'is-active' : ''}`}
            >
              <span className="h-4 w-4" aria-hidden="true" role="img" aria-label={item.label}>{item.icon}</span>
              <span className="text-xs font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
