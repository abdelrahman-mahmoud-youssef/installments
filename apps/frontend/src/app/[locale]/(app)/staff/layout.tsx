import { AdminAccessGate } from '@/components/access/admin-access-gate';

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return <AdminAccessGate>{children}</AdminAccessGate>;
}
