import { ModuleAccessGate } from '@/components/access/module-access-gate';

export default function NewJameyaLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleAccessGate module="jameyas" level="ACT">
      {children}
    </ModuleAccessGate>
  );
}
