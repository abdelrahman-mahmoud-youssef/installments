import { ModuleAccessGate } from '@/components/access/module-access-gate';

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleAccessGate module="reports">
      {children}
    </ModuleAccessGate>
  );
}
