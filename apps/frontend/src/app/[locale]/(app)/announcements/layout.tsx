import { ModuleAccessGate } from '@/components/access/module-access-gate';

export default function AnnouncementsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleAccessGate module="adsAndOffers">
      {children}
    </ModuleAccessGate>
  );
}
