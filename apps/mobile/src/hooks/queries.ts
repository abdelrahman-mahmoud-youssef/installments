import {
  keepPreviousData,
  QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  CreateAnnouncementInput,
  createAnnouncement,
  listAnnouncements,
  listAnnouncementSubscribers,
  SubscriberListParams,
} from '@/api/announcements';
import { listAuditLogs } from '@/api/audit';
import {
  AccessProfile,
  ChangePasswordInput,
  disableTwoFactor,
  enableTwoFactor,
  setupTwoFactor,
} from '@/api/auth';
import { getBranding, removeLogo, UpdateBrandingInput, updateBranding, uploadLogo } from '@/api/branding';
import {
  cancelJameya,
  createJameya,
  CreateJameyaInput,
  createJameyaPayment,
  createJameyaPayout,
  getJameya,
  JameyaListParams,
  JameyaMoneyEntryInput,
  JameyaPayment,
  JameyaPaymentInput,
  listJameyaPayments,
  listJameyas,
  previewJameya,
  updateJameya,
  UpdateJameyaInput,
} from '@/api/jameyas';
import { PaginatedResult } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import {
  CounterpartyHistoryParams,
  CounterpartyListParams,
  CreateCounterpartyAdjustmentInput,
  createCounterparty,
  createCounterpartyAdjustment,
  deleteCounterparty,
  getCounterparty,
  getCounterpartyHistory,
  listCounterparties,
  SaveCounterpartyInput,
  setCounterpartyPinned,
  updateCounterparty,
} from '@/api/counterparties';
import {
  createOffer,
  deleteOffer,
  listOffers,
  OfferListParams,
  SaveOfferInput,
  setOffersVisibility,
  updateOffer,
} from '@/api/offers';
import {
  cancelContract,
  ContractListParams,
  createContract,
  CreateContractInput,
  getContract,
  listContracts,
  listContractTags,
  updateContractTag,
} from '@/api/contracts';
import {
  createCustomer,
  CreateCustomerInput,
  CustomerDuplicateParams,
  CustomerListParams,
  deleteCustomer,
  findCustomerDuplicates,
  getCustomer,
  listCustomerNotifications,
  listCustomers,
  restoreCustomer,
  SaveCustomerInput,
  updateCustomer,
} from '@/api/customers';
import { getDashboard } from '@/api/dashboard';
import {
  disconnectTelegram,
  getNotificationSettings,
  NotificationLanguage,
  NotificationSettings,
  ReminderMessageToggles,
  saveTelegramBotToken,
  sendTelegramTestMessage,
  setNotificationLanguage,
  setTelegramPublicVisibility,
  updateReminderMessageToggles,
} from '@/api/notification-settings';
import {
  CreatePaymentMethodInput,
  createPaymentMethod,
  deletePaymentMethod,
  listPaymentMethods,
  UpdatePaymentMethodInput,
  updatePaymentMethod,
} from '@/api/payment-methods';
import {
  CreatePaymentMethodTransactionInput,
  createPaymentMethodTransaction,
  getPaymentMethodMonthlySummary,
  listPaymentMethodTransactions,
  PaymentMethodTransactionListParams,
} from '@/api/payment-method-transactions';
import {
  ApprovePaymentClaimInput,
  approvePaymentClaim,
  DeclinePaymentClaimInput,
  declinePaymentClaim,
  listPaymentClaims,
  PaymentClaimListParams,
} from '@/api/payment-claims';
import { CreatePaymentInput, createPayment } from '@/api/payments';
import { createShareLink } from '@/api/share-links';
import { getReports } from '@/api/reports';
import {
  CreateStaffInput,
  createStaff,
  listAccessPresets,
  listStaff,
  setStaffAccess,
  setStaffActive,
  setStaffWalletAccess,
  StaffWalletAccessInput,
} from '@/api/staff';
import {
  CreateSupportMessageInput,
  createSupportMessage,
  listSupportMessages,
  markSupportRepliesSeen,
} from '@/api/support';

const PAGE_SIZE = 20;
const BADGE_REFRESH_INTERVAL_MS = 60_000;

function nextPageParam<T>(lastPage: PaginatedResult<T>): number | undefined {
  return lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined;
}

export const queryKeys = {
  dashboard: ['dashboard'] as const,
  customers: (params: CustomerListParams) => ['customers', params] as const,
  customer: (id: string) => ['customers', 'detail', id] as const,
  contracts: (params: ContractListParams) => ['contracts', params] as const,
  contract: (id: string) => ['contracts', 'detail', id] as const,
  contractsRoot: ['contracts'] as const,
  contractTags: ['contracts', 'tags'] as const,
  customersRoot: ['customers'] as const,
  customerNotifications: (id: string) => ['customers', 'notifications', id] as const,
  paymentMethods: ['payment-methods'] as const,
  staff: ['staff'] as const,
  staffAccessPresets: ['staff', 'access-presets'] as const,
  auditLogs: ['audit-logs'] as const,
  offers: (params: OfferListParams) => ['offers', params] as const,
  branding: ['branding'] as const,
  paymentMethodTransactionsRoot: ['payment-method-transactions'] as const,
  paymentMethodTransactions: (paymentMethodId: string, params: PaymentMethodTransactionListParams) =>
    ['payment-method-transactions', paymentMethodId, 'list', params] as const,
  paymentMethodSummary: (paymentMethodId: string, month: string) =>
    ['payment-method-transactions', paymentMethodId, 'summary', month] as const,
  counterpartiesRoot: ['counterparties'] as const,
  counterparties: (params: CounterpartyListParams) => ['counterparties', 'list', params] as const,
  counterparty: (id: string) => ['counterparties', 'detail', id] as const,
  counterpartyHistory: (id: string, params: CounterpartyHistoryParams) =>
    ['counterparties', 'history', id, params] as const,
  paymentClaimsRoot: ['payment-claims'] as const,
  paymentClaims: (params: PaymentClaimListParams) => ['payment-claims', 'list', params] as const,
  reportsRoot: ['reports'] as const,
  reports: (month: string) => ['reports', month] as const,
  supportMessages: ['support'] as const,
  announcements: ['announcements', 'list'] as const,
  announcementSubscribers: (params: SubscriberListParams) => ['announcements', 'subscribers', params] as const,
  notificationSettings: ['settings', 'notifications'] as const,
  jameyasRoot: ['jameyas'] as const,
  jameyas: (params: JameyaListParams) => ['jameyas', 'list', params] as const,
  jameya: (id: string) => ['jameyas', 'detail', id] as const,
  jameyaPayments: (id: string) => ['jameyas', 'payments', id] as const,
  jameyaMemberPayments: (id: string, customerId: string | null) =>
    ['jameyas', 'member-payments', id, customerId] as const,
};

export function useDashboard(enabled = true) {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: getDashboard,
    refetchInterval: BADGE_REFRESH_INTERVAL_MS,
    enabled,
  });
}

export function useCustomers(params: Omit<CustomerListParams, 'page' | 'limit'>) {
  return useInfiniteQuery({
    queryKey: queryKeys.customers(params),
    queryFn: ({ pageParam }) => listCustomers({ ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
}

export function useCustomer(id: string) {
  return useQuery({ queryKey: queryKeys.customer(id), queryFn: () => getCustomer(id) });
}

export function useContracts(params: Omit<ContractListParams, 'page' | 'limit'>) {
  return useInfiniteQuery({
    queryKey: queryKeys.contracts(params),
    queryFn: ({ pageParam }) => listContracts({ ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
}

export function useContract(id: string) {
  return useQuery({ queryKey: queryKeys.contract(id), queryFn: () => getContract(id) });
}

export function useContractTags(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.contractTags, queryFn: listContractTags, enabled });
}

export function useCreateContract() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateContractInput) => createContract(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.contractsRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customersRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useCancelContract(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => cancelContract(contractId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.contractsRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customersRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useUpdateContractTag(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tag: string) => updateContractTag(contractId, tag),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.contractsRoot }),
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCustomerInput) => createCustomer(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.customersRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useUpdateCustomer(customerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveCustomerInput) => updateCustomer(customerId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.customersRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.contractsRoot });
    },
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (customerId: string) => deleteCustomer(customerId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.customersRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useRestoreCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (customerId: string) => restoreCustomer(customerId),
    onSuccess: (_customer, customerId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.customersRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customer(customerId) });
    },
  });
}

export function useFindCustomerDuplicates() {
  return useMutation({
    mutationFn: (params: CustomerDuplicateParams) => findCustomerDuplicates(params),
  });
}

export function useCustomerNotifications(customerId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: queryKeys.customerNotifications(customerId),
    queryFn: ({ pageParam }) => listCustomerNotifications(customerId, { page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled,
  });
}

export function useCreateShareLink() {
  return useMutation({ mutationFn: (targetPath: string) => createShareLink(targetPath) });
}

export function useRecordPayment(contractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: CreatePaymentInput; idempotencyKey: string }) =>
      createPayment(input, idempotencyKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.contract(contractId) });
      void queryClient.invalidateQueries({ queryKey: ['contracts'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethods });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reportsRoot });
    },
  });
}

export function usePaymentMethods(enabled = true) {
  return useQuery({ queryKey: queryKeys.paymentMethods, queryFn: listPaymentMethods, enabled });
}

export function useCreatePaymentMethod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePaymentMethodInput) => createPaymentMethod(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethods }),
  });
}

export function useUpdatePaymentMethod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdatePaymentMethodInput }) =>
      updatePaymentMethod(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethods }),
  });
}

export function useDeletePaymentMethod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePaymentMethod(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethods }),
  });
}

export function useStaff() {
  return useQuery({ queryKey: queryKeys.staff, queryFn: listStaff });
}

export function useCreateStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateStaffInput) => createStaff(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.staff }),
  });
}

export function useSetStaffActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => setStaffActive(id, isActive),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.staff }),
  });
}

export function useStaffAccessPresets(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.staffAccessPresets, queryFn: listAccessPresets, enabled, staleTime: Infinity });
}

export function useSetStaffAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, access }: { id: string; access: AccessProfile }) => setStaffAccess(id, access),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.staff }),
  });
}

export function useSetStaffWalletAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: StaffWalletAccessInput }) => setStaffWalletAccess(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.staff }),
  });
}

export function useAuditLogs() {
  return useInfiniteQuery({
    queryKey: queryKeys.auditLogs,
    queryFn: ({ pageParam }) => listAuditLogs({ page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
}

export function useOffers(params: Omit<OfferListParams, 'page' | 'limit'>, enabled = true) {
  return useInfiniteQuery({
    queryKey: queryKeys.offers(params),
    queryFn: ({ pageParam }) => listOffers({ ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled,
  });
}

export function useCreateOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveOfferInput) => createOffer(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['offers'] }),
  });
}

export function useUpdateOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<SaveOfferInput> }) => updateOffer(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['offers'] }),
  });
}

export function useDeleteOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteOffer(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['offers'] }),
  });
}

export function useSetOffersVisibility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (showOffersOnPublicPage: boolean) => setOffersVisibility(showOffersOnPublicPage),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.branding }),
  });
}

export function useBranding(enabled = true) {
  return useQuery({ queryKey: queryKeys.branding, queryFn: getBranding, enabled });
}

export function useUpdateBranding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateBrandingInput) => updateBranding(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.branding }),
  });
}

export function useUploadLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (image: string) => uploadLogo(image),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.branding }),
  });
}

export function useRemoveLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => removeLogo(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.branding }),
  });
}

export function usePaymentMethodTransactions(
  paymentMethodId: string,
  params: Omit<PaymentMethodTransactionListParams, 'page' | 'limit'>,
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: queryKeys.paymentMethodTransactions(paymentMethodId, params),
    queryFn: ({ pageParam }) =>
      listPaymentMethodTransactions(paymentMethodId, { ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled,
  });
}

export function usePaymentMethodMonthlySummary(paymentMethodId: string, month: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.paymentMethodSummary(paymentMethodId, month),
    queryFn: () => getPaymentMethodMonthlySummary(paymentMethodId, month),
    enabled,
  });
}

export function useCreatePaymentMethodTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      paymentMethodId,
      input,
    }: {
      paymentMethodId: string;
      input: CreatePaymentMethodTransactionInput;
    }) => createPaymentMethodTransaction(paymentMethodId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethodTransactionsRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethods });
      void queryClient.invalidateQueries({ queryKey: queryKeys.counterpartiesRoot });
    },
  });
}

export function useCounterparties(params: Omit<CounterpartyListParams, 'page' | 'limit'>, enabled = true) {
  return useInfiniteQuery({
    queryKey: queryKeys.counterparties(params),
    queryFn: ({ pageParam }) => listCounterparties({ ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled,
  });
}

export function useCounterparty(id: string, enabled = true) {
  return useQuery({ queryKey: queryKeys.counterparty(id), queryFn: () => getCounterparty(id), enabled });
}

export function useCounterpartyHistory(
  id: string,
  params: Omit<CounterpartyHistoryParams, 'page' | 'limit'>,
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: queryKeys.counterpartyHistory(id, params),
    queryFn: ({ pageParam }) => getCounterpartyHistory(id, { ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled,
  });
}

export function useCreateCounterparty() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveCounterpartyInput) => createCounterparty(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.counterpartiesRoot }),
  });
}

export function useUpdateCounterparty() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: SaveCounterpartyInput }) => updateCounterparty(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.counterpartiesRoot }),
  });
}

export function useSetCounterpartyPinned() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isPinned }: { id: string; isPinned: boolean }) => setCounterpartyPinned(id, isPinned),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.counterpartiesRoot }),
  });
}

export function useDeleteCounterparty() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCounterparty(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.counterpartiesRoot }),
  });
}

export function useCreateCounterpartyAdjustment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CreateCounterpartyAdjustmentInput }) =>
      createCounterpartyAdjustment(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.counterpartiesRoot }),
  });
}

export function usePaymentClaims(params: Omit<PaymentClaimListParams, 'page' | 'limit'>) {
  return useInfiniteQuery({
    queryKey: queryKeys.paymentClaims(params),
    queryFn: ({ pageParam }) => listPaymentClaims({ ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
}

function invalidateAfterClaimReview(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: queryKeys.paymentClaimsRoot });
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  void queryClient.invalidateQueries({ queryKey: ['contracts'] });
  void queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethods });
  void queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethodTransactionsRoot });
  void queryClient.invalidateQueries({ queryKey: queryKeys.reportsRoot });
}

export function useApprovePaymentClaim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ApprovePaymentClaimInput }) => approvePaymentClaim(id, input),
    onSettled: () => invalidateAfterClaimReview(queryClient),
  });
}

export function useDeclinePaymentClaim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: DeclinePaymentClaimInput }) => declinePaymentClaim(id, input),
    onSettled: () => invalidateAfterClaimReview(queryClient),
  });
}

export function useReports(month: string) {
  return useQuery({
    queryKey: queryKeys.reports(month),
    queryFn: () => getReports(month),
    placeholderData: keepPreviousData,
  });
}

export function useSupportMessages() {
  return useQuery({
    queryKey: queryKeys.supportMessages,
    queryFn: listSupportMessages,
    refetchInterval: BADGE_REFRESH_INTERVAL_MS,
  });
}

export function useCreateSupportMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSupportMessageInput) => createSupportMessage(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.supportMessages }),
  });
}

export function useMarkSupportRepliesSeen() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => markSupportRepliesSeen(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.supportMessages }),
  });
}

export function useAnnouncements() {
  return useInfiniteQuery({
    queryKey: queryKeys.announcements,
    queryFn: ({ pageParam }) => listAnnouncements({ page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
}

export function useAnnouncementSubscribers(params: Omit<SubscriberListParams, 'page' | 'limit'>, enabled = true) {
  return useInfiniteQuery({
    queryKey: queryKeys.announcementSubscribers(params),
    queryFn: ({ pageParam }) => listAnnouncementSubscribers({ ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled,
  });
}

export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAnnouncementInput) => createAnnouncement(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.announcements }),
  });
}

export function useNotificationSettings(enabled = true) {
  return useQuery({ queryKey: queryKeys.notificationSettings, queryFn: getNotificationSettings, enabled });
}

function useNotificationSettingsMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<NotificationSettings>,
  applyOptimistic?: (settings: NotificationSettings, variables: TVariables) => NotificationSettings,
) {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.notificationSettings;
  return useMutation({
    mutationFn,
    onMutate: async (variables: TVariables) => {
      const previous = queryClient.getQueryData<NotificationSettings>(queryKey);
      if (applyOptimistic && previous) {
        await queryClient.cancelQueries({ queryKey });
        queryClient.setQueryData(queryKey, applyOptimistic(previous, variables));
      }
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    onSuccess: (settings) => queryClient.setQueryData(queryKey, settings),
  });
}

export function useSaveTelegramBotToken() {
  return useNotificationSettingsMutation((token: string) => saveTelegramBotToken(token));
}

export function useDisconnectTelegram() {
  return useNotificationSettingsMutation<void>(() => disconnectTelegram());
}

export function useSetNotificationLanguage() {
  return useNotificationSettingsMutation(
    (language: NotificationLanguage) => setNotificationLanguage(language),
    (settings, language) => ({ ...settings, notificationLanguage: language }),
  );
}

export function useSetTelegramPublicVisibility() {
  return useNotificationSettingsMutation(
    (isVisible: boolean) => setTelegramPublicVisibility(isVisible),
    (settings, isVisible) => ({ ...settings, showTelegramOnPublicPage: isVisible }),
  );
}

export function useUpdateReminderMessageToggles() {
  return useNotificationSettingsMutation(
    (toggles: Partial<ReminderMessageToggles>) => updateReminderMessageToggles(toggles),
    (settings, toggles) => ({ ...settings, reminderMessage: { ...settings.reminderMessage, ...toggles } }),
  );
}

export function useSendTelegramTestMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => sendTelegramTestMessage(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.notificationSettings }),
  });
}

export function useChangePassword() {
  const { changePassword } = useAuth();
  return useMutation({ mutationFn: (input: ChangePasswordInput) => changePassword(input) });
}

export function useSetupTwoFactor() {
  return useMutation({ mutationFn: () => setupTwoFactor() });
}

export function useEnableTwoFactor() {
  return useMutation({ mutationFn: (code: string) => enableTwoFactor(code) });
}

export function useDisableTwoFactor() {
  return useMutation({ mutationFn: (code: string) => disableTwoFactor(code) });
}

export function useJameyas(params: Omit<JameyaListParams, 'page' | 'limit'>, enabled = true) {
  return useInfiniteQuery({
    queryKey: queryKeys.jameyas(params),
    queryFn: ({ pageParam }) => listJameyas({ ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled,
  });
}

export function useJameya(id: string, enabled = true) {
  return useQuery({ queryKey: queryKeys.jameya(id), queryFn: () => getJameya(id), enabled });
}

export function useJameyaPayments(id: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: queryKeys.jameyaPayments(id),
    queryFn: ({ pageParam }) => listJameyaPayments(id, { page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
    enabled,
  });
}

const MEMBER_PAYMENTS_PAGE_SIZE = 100;

async function listAllJameyaPayments(id: string): Promise<JameyaPayment[]> {
  const payments: JameyaPayment[] = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
    const result = await listJameyaPayments(id, { page, limit: MEMBER_PAYMENTS_PAGE_SIZE });
    payments.push(...result.data);
    totalPages = result.totalPages;
  }
  return payments;
}

export function useJameyaMemberPayments(id: string, customerId: string | null) {
  return useQuery({
    queryKey: queryKeys.jameyaMemberPayments(id, customerId),
    queryFn: async () => (await listAllJameyaPayments(id)).filter((payment) => payment.customerId === customerId),
    enabled: customerId !== null,
  });
}

export function useJameyaPreview(input: CreateJameyaInput | null) {
  return useQuery({
    queryKey: ['jameyas', 'preview', input] as const,
    queryFn: () => previewJameya(input as CreateJameyaInput),
    enabled: input !== null,
    placeholderData: (previous) => previous,
    retry: false,
  });
}

export function usePreviewJameya() {
  return useMutation({ mutationFn: (input: CreateJameyaInput) => previewJameya(input) });
}

export function useCreateJameya() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateJameyaInput) => createJameya(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.jameyasRoot });
    },
  });
}

export function useUpdateJameya(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateJameyaInput) => updateJameya(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.jameyasRoot });
    },
  });
}

export function useRecordJameyaPayment(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: JameyaPaymentInput) => createJameyaPayment(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.jameyasRoot });
    },
  });
}

export function useCreateJameyaPayout(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cycleId, input }: { cycleId: string; input: JameyaMoneyEntryInput }) =>
      createJameyaPayout(id, cycleId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.jameyasRoot });
    },
  });
}

export function useCancelJameya(jameyaId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => cancelJameya(jameyaId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.jameyasRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customersRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}
