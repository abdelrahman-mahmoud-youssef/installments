import { ModuleAccessGate } from '@/components/access/module-access-gate';

export default function PaymentClaimsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleAccessGate module="paymentClaims">
      {children}
    </ModuleAccessGate>
  );
}
