import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelContract,
  ContractListParams,
  createContract,
  getContract,
  listContracts,
  listContractTags,
  updateContractTag,
} from '@/lib/api/contracts';
import { ContractInput } from '@/lib/schemas/contract';
import { customerKeys } from './use-customers';

export const contractKeys = {
  all: ['contracts'] as const,
  list: (params: ContractListParams) => [...contractKeys.all, 'list', params] as const,
  detail: (id: string) => [...contractKeys.all, 'detail', id] as const,
  tags: () => [...contractKeys.all, 'tags'] as const,
};

export function useContracts(params: ContractListParams) {
  return useQuery({
    queryKey: contractKeys.list(params),
    queryFn: () => listContracts(params),
    placeholderData: (previousData) => previousData,
  });
}

export function useContract(id: string) {
  return useQuery({
    queryKey: contractKeys.detail(id),
    queryFn: () => getContract(id),
    enabled: Boolean(id),
  });
}

export function usePrefetchContract() {
  const queryClient = useQueryClient();
  return (id: string) => {
    void queryClient.prefetchQuery({ queryKey: contractKeys.detail(id), queryFn: () => getContract(id) });
  };
}

export function useCreateContract() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ContractInput) => createContract(input),
    onSuccess: (contract) => {
      queryClient.invalidateQueries({ queryKey: contractKeys.all });
      queryClient.invalidateQueries({ queryKey: customerKeys.detail(contract.customer.id) });
    },
  });
}

export function useCancelContract(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => cancelContract(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contractKeys.all });
      queryClient.invalidateQueries({ queryKey: contractKeys.detail(id) });
    },
  });
}

export function useContractTags({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: contractKeys.tags(),
    queryFn: listContractTags,
    enabled,
  });
}

export function useUpdateContractTag(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (tag: string | null) => updateContractTag(id, tag),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contractKeys.all });
      queryClient.invalidateQueries({ queryKey: contractKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: contractKeys.tags() });
    },
  });
}
