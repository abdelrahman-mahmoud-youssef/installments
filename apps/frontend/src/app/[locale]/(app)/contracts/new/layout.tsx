import { ModuleAccessGate } from '@/components/access/module-access-gate';

export default function NewContractLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleAccessGate module="contracts" level="ACT">
      {children}
    </ModuleAccessGate>
  );
}
