import type { PushConfigResponse, PushSubscriptionInput } from '@shared/types';
import { apiClient } from './apiClient';

export async function fetchPushConfig(): Promise<PushConfigResponse> {
  const { data } = await apiClient.get<PushConfigResponse>('/notifications/config');
  return data;
}

export async function savePushSubscription(input: PushSubscriptionInput): Promise<void> {
  await apiClient.post('/notifications/subscribe', input);
}

export async function deletePushSubscription(endpoint: string): Promise<void> {
  await apiClient.post('/notifications/unsubscribe', { endpoint });
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
