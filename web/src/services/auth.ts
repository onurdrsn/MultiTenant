import { api } from './api';
import type { AuthResponse, LoginRequest, RegisterRequest } from '../types';

export const authService = {
    login: async (data: LoginRequest): Promise<AuthResponse> => {
        return api.post<AuthResponse>('/auth/login', data);
    },

    register: async (data: RegisterRequest): Promise<AuthResponse> => {
        return api.post<AuthResponse>('/auth/register', data);
    },

    me: async (): Promise<AuthResponse['user']> => {
        return api.get<AuthResponse['user']>('/auth/me');
    },

    logout: () => {
        localStorage.removeItem('token');
    },

    verify: async (data: { email: string; token: string }): Promise<{ message: string }> => {
        return api.post<{ message: string }>('/auth/verify', data);
    },

    resendVerification: async (email: string): Promise<{ message: string }> => {
        return api.post<{ message: string }>('/auth/resend', { email });
    },
};
