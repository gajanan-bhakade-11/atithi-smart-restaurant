export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export function resolveImageUrl(url?: string): string {
  if (!url) return '/images/north-indian-thali.jpg';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  if (url.startsWith('/uploads/')) {
    return `${BACKEND_ORIGIN}${url}`;
  }
  return url;
}

export function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'ssr_session_placeholder';
  let sid = localStorage.getItem('atithi_session_id');
  if (!sid || sid.length < 6) {
    sid = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('atithi_session_id', sid);
  }
  return sid;
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('atithi_auth_token');
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipSession?: boolean; isFormData?: boolean } = {}
): Promise<T> {
  const { skipSession, isFormData, headers, ...rest } = options;
  const reqHeaders: Record<string, string> = {
    ...(headers as Record<string, string>),
  };

  if (!isFormData && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  if (!skipSession && typeof window !== 'undefined') {
    reqHeaders['x-session-id'] = getOrCreateSessionId();
  }

  const token = getAuthToken();
  if (token && !reqHeaders['Authorization']) {
    reqHeaders['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: reqHeaders,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    if (!response.ok) {
      throw new ApiError(response.status, 'EXPORT_ERROR', 'Failed to export report');
    }
    return (await response.text()) as unknown as T;
  }

  const json = await response.json().catch(() => ({}));
  if (!response.ok || json.success === false) {
    throw new ApiError(
      response.status,
      json?.error?.code || 'API_ERROR',
      json?.error?.message || `Request failed (${response.status})`,
      json?.error?.details
    );
  }

  return json.data as T;
}
