import { CustomerDirectory } from '@/components/customers/customer-directory';
import { JameyasTabs } from '@/components/jameyas/jameyas-tabs';

export default function JameyaMembersPage() {
  return <CustomerDirectory kind="JAMEYA" tabs={<JameyasTabs />} />;
}
