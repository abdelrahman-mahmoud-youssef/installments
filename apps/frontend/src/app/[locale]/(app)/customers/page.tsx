import { ModuleAccessGate } from '@/components/access/module-access-gate';
import { CustomerDirectory } from '@/components/customers/customer-directory';

export default function CustomersPage() {
  return (
    <ModuleAccessGate module="customers">
      <CustomerDirectory kind="CONTRACT" />
    </ModuleAccessGate>
  );
}
