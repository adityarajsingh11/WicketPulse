import type { AuthCredentials, AuthResponse, MeResponse, SignupInput, User } from '@shared/types';
import { API_ENDPOINTS } from '../constants/appConfig';
import { apiClient } from './apiClient';

export async function signup(input: SignupInput): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>(API_ENDPOINTS.AUTH_SIGNUP, input);
  return data;
}

export async function login(input: AuthCredentials): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>(API_ENDPOINTS.AUTH_LOGIN, input);
  return data;
}

export async function fetchCurrentUser(): Promise<User> {
  const { data } = await apiClient.get<MeResponse>(API_ENDPOINTS.AUTH_ME);
  return data.user;
}
