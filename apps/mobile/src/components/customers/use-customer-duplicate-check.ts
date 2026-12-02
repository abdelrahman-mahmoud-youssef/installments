import { useState } from 'react';
import { CustomerDuplicate, CustomerDuplicateParams } from '@/api/customers';
import { useFindCustomerDuplicates } from '@/hooks/queries';

interface DuplicateCheck {
  key: string;
  matches: CustomerDuplicate[];
}

const NO_MATCHES: CustomerDuplicate[] = [];

function duplicateCheckKey({ name, phone, kind }: CustomerDuplicateParams): string {
  return JSON.stringify([name, phone, kind]);
}

export function useCustomerDuplicateCheck(params: CustomerDuplicateParams) {
  const findDuplicates = useFindCustomerDuplicates();
  const [check, setCheck] = useState<DuplicateCheck | null>(null);
  const currentKey = duplicateCheckKey(params);
  const isAlreadyChecked = check?.key === currentKey;
  const matches = isAlreadyChecked ? check.matches : NO_MATCHES;

  const findUnconfirmedDuplicates = async (): Promise<CustomerDuplicate[]> => {
    if (isAlreadyChecked) {
      return NO_MATCHES;
    }
    try {
      const found = await findDuplicates.mutateAsync(params);
      setCheck({ key: currentKey, matches: found });
      return found;
    } catch {
      return NO_MATCHES;
    }
  };

  const reset = () => setCheck(null);

  return { matches, isChecking: findDuplicates.isPending, findUnconfirmedDuplicates, reset };
}
