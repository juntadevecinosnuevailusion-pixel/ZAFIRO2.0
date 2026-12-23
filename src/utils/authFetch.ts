let memoryAccessToken: string | null = null;

export function setMemoryAccessToken(token: string | null) {
  memoryAccessToken = token;
}

export function getMemoryAccessToken(): string | null {
  return memoryAccessToken;
}

export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  
  if (memoryAccessToken) {
    headers.set('Authorization', `Bearer ${memoryAccessToken}`);
  }
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  let response = await fetch(url, {
    ...options,
    headers
  });

  if (response.status === 401 && !url.includes('/api/auth/login') && !url.includes('/api/auth/refresh')) {
    try {
      const refreshRes = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const refreshData = await refreshRes.json();
      if (refreshRes.ok && refreshData.success && refreshData.token) {
        memoryAccessToken = refreshData.token;
        headers.set('Authorization', `Bearer ${memoryAccessToken}`);
        response = await fetch(url, {
          ...options,
          headers
        });
      } else {
        memoryAccessToken = null;
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('zafiro_auth_unauthorized'));
        }
      }
    } catch {
      memoryAccessToken = null;
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('zafiro_auth_unauthorized'));
      }
    }
  } else if (response.status === 403) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('zafiro_auth_forbidden'));
    }
  }

  return response;
}
