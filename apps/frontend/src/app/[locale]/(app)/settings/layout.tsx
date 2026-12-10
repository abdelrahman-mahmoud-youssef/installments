import { AdminAccessGate } from '@/components/access/admin-access-gate';

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <AdminAccessGate>{children}</AdminAccessGate>;
}
