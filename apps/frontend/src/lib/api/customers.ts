import { CustomerKind, CustomerStatus } from '@/lib/enums';
import { fileToBase64 } from '@/lib/file';
import { CustomerInput } from '@/lib/schemas/customer';
import { apiClient, hasApiErrorCode } from './client';
import { buildQuery, PaginatedResult } from './pagination';

const CUSTOMER_IN_USE_ERROR_CODE = 'CUSTOMER_IN_USE';

export interface Customer {
  id: string;
  publicId: string;
  name: string;
  phone: string;
  address: string | null;
  notes: string | null;
  photoUrl: string | null;
  idImageFrontUrl: string | null;
  idImageBackUrl: string | null;
  status: CustomerStatus;
  kind: CustomerKind;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerContractSummary {
  id: string;
  productName: string;
  totalAmount: number;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

export interface CustomerDetail extends Customer {
  contracts: CustomerContractSummary[];
}

export interface CustomerListItem extends Customer {
  hasOverdue: boolean;
}

export interface CustomerListParams {
  q?: string;
  status?: CustomerStatus;
  kind?: CustomerKind;
  delayedOnly?: boolean;
  page?: number;
  limit?: number;
}

export function listCustomers(params: CustomerListParams): Promise<PaginatedResult<CustomerListItem>> {
  return apiClient.get(`customers${buildQuery(params)}`);
}

export function getCustomer(id: string): Promise<CustomerDetail> {
  return apiClient.get(`customers/${id}`);
}

async function toCustomerPayload(input: Partial<CustomerInput>): Promise<Record<string, unknown>> {
  const { photo, idImageFront, idImageBack, ...rest } = input;
  const [encodedPhoto, encodedFront, encodedBack] = await Promise.all([
    photo ? fileToBase64(photo) : undefined,
    idImageFront ? fileToBase64(idImageFront) : undefined,
    idImageBack ? fileToBase64(idImageBack) : undefined,
  ]);
  return { ...rest, photo: encodedPhoto, idImageFront: encodedFront, idImageBack: encodedBack };
}

export interface CustomerCreateInput extends CustomerInput {
  kind?: CustomerKind;
}

export async function createCustomer(input: CustomerCreateInput): Promise<Customer> {
  return apiClient.post('customers', await toCustomerPayload(input));
}

export async function updateCustomer(id: string, input: Partial<CustomerInput>): Promise<Customer> {
  return apiClient.patch(`customers/${id}`, await toCustomerPayload(input));
}

export function deleteCustomer(id: string): Promise<void> {
  return apiClient.delete(`customers/${id}`);
}

export function isCustomerInUseError(error: unknown): boolean {
  return hasApiErrorCode(error, CUSTOMER_IN_USE_ERROR_CODE);
}

export function restoreCustomer(id: string): Promise<Customer> {
  return apiClient.patch(`customers/${id}/restore`);
}

export interface CustomerDuplicateParams {
  name?: string;
  phone?: string;
  kind?: CustomerKind;
}

export interface CustomerDuplicate {
  id: string;
  name: string;
  phone: string;
  status: CustomerStatus;
}

export function findCustomerDuplicates(params: CustomerDuplicateParams): Promise<CustomerDuplicate[]> {
  return apiClient.get(`customers/duplicates${buildQuery(params)}`);
}

export type CustomerNotificationType = 'REMINDER' | 'BROADCAST';
export type CustomerNotificationChannel = 'TELEGRAM' | 'WHATSAPP';

export interface CustomerNotificationHistoryItem {
  id: string;
  type: CustomerNotificationType;
  channel: CustomerNotificationChannel;
  success: boolean;
  error: string | null;
  sentAt: string;
  preview: string | null;
}

export interface CustomerNotificationParams {
  page?: number;
  limit?: number;
}

export function getCustomerNotifications(
  id: string,
  params: CustomerNotificationParams,
): Promise<PaginatedResult<CustomerNotificationHistoryItem>> {
  return apiClient.get(`customers/${id}/notifications${buildQuery(params)}`);
}
