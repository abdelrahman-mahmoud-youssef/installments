import { ModuleAccessGate } from '@/components/access/module-access-gate';

export default function PaymentMethodsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleAccessGate module="wallets">
      {children}
    </ModuleAccessGate>
  );
}
