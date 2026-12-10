import { CustomerKind } from '@/api/customers';

interface CustomerKindCopyKeys {
  title: string;
  searchPlaceholder: string;
  newAction: string;
  formNewTitle: string;
  formEditTitle: string;
  empty: string;
  emptyHint: string;
  emptySearch: string;
  pickerTitle: string;
}

export const customerKindCopyKeys: Record<CustomerKind, CustomerKindCopyKeys> = {
  CONTRACT: {
    title: 'customers.title',
    searchPlaceholder: 'customers.searchPlaceholder',
    newAction: 'customerForm.newTitle',
    formNewTitle: 'customerForm.newTitle',
    formEditTitle: 'customerForm.editTitle',
    empty: 'customers.empty',
    emptyHint: 'customers.emptyHint',
    emptySearch: 'customers.emptySearch',
    pickerTitle: 'contractForm.chooseCustomer',
  },
  JAMEYA: {
    title: 'jameyaMembers.title',
    searchPlaceholder: 'jameyaMembers.searchPlaceholder',
    newAction: 'jameyaMembers.newMember',
    formNewTitle: 'customerForm.newMemberTitle',
    formEditTitle: 'customerForm.editMemberTitle',
    empty: 'jameyaMembers.empty',
    emptyHint: 'jameyaMembers.emptyHint',
    emptySearch: 'jameyaMembers.emptySearch',
    pickerTitle: 'jameyas.new.chooseMember',
  },
};
