import { ModuleAccessGate } from '@/components/access/module-access-gate';

export default function ActivityLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleAccessGate module="activityLog">
      {children}
    </ModuleAccessGate>
  );
}
