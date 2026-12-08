"use client";

export interface AuthUser {
  id: string;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  fullName: string;
  email: string;
  mobileNumber?: string | null;
  age?: number | null;
  occupation?: string | null;
  createdAt?: string;
}

const TOKEN_KEY = "borrowbeacon_auth_token";
const LEGACY_TOKEN_KEY = "vertex_auth_token";
const USER_KEY = "borrowbeacon_user";
const LEGACY_USER_KEY = "vertex_user";
export const AUTH_CHANGE_EVENT = "borrowbeacon-auth-change";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY) || localStorage.getItem(LEGACY_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: AuthUser): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(LEGACY_TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  localStorage.setItem(LEGACY_USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
}

export function updateStoredUser(user: AuthUser): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  localStorage.setItem(LEGACY_USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(LEGACY_USER_KEY);
  window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
