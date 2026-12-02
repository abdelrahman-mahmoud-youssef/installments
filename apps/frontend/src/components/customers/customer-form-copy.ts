import { CustomerKind } from '@/lib/enums';

export const CUSTOMER_FORM_COPY_KEYS = {
  CONTRACT: {
    newTitle: 'newTitle',
    editTitle: 'editTitle',
    newDescription: 'newDescription',
    editDescription: 'editDescription',
    create: 'create',
    created: 'created',
    updated: 'updated',
    saveAsNew: 'saveAsNew',
    duplicateTitle: 'duplicateTitle',
    useExisting: 'useExisting',
  },
  JAMEYA: {
    newTitle: 'memberNewTitle',
    editTitle: 'memberEditTitle',
    newDescription: 'memberNewDescription',
    editDescription: 'memberEditDescription',
    create: 'memberCreate',
    created: 'memberCreated',
    updated: 'memberUpdated',
    saveAsNew: 'memberSaveAsNew',
    duplicateTitle: 'memberDuplicateTitle',
    useExisting: 'memberUseExisting',
  },
} as const satisfies Record<CustomerKind, Record<string, string>>;
