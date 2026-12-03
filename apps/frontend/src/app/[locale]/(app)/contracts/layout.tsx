import { ModuleAccessGate } from '@/components/access/module-access-gate';

export default function ContractsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleAccessGate module="contracts">
      {children}
    </ModuleAccessGate>
  );
}
