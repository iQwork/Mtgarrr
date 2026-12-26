import type {
  AdminAuthStatus,
  AdminDashboardSummary,
  Category,
  ContactMessage,
  Offer,
  Order,
  OrderStatus,
  Product,
  StorefrontPayload,
} from '../shared/types';

// Session token held strictly in JS memory (never written to localStorage/sessionStorage)
let adminToken: string | null = null;

export function setAdminToken(token: string | null): void {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  useAdmin = false,
  retryCount = 0,
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (useAdmin && adminToken) {
    headers.set('Authorization', `Bearer ${adminToken}`);
  }

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      method,
      headers,
      cache: 'no-store',
      credentials: 'same-origin',
    });
  } catch (networkErr) {
    if (method === 'GET' && retryCount < 1) {
      await new Promise((r) => window.setTimeout(r, 600));
      return requestJson<T>(url, options, useAdmin, retryCount + 1);
    }
    const reason = networkErr instanceof Error ? networkErr.message : 'Failed to fetch';
    throw new Error(`[NETWORK_ERROR] تعذر الاتصال بالخادم (${url}): ${reason}`);
  }

  const contentType = res.headers.get('content-type') || '';
  const isJsonResponse = contentType.includes('application/json');

  if (
    method === 'GET' &&
    retryCount < 1 &&
    (res.status === 502 || res.status === 503 || res.status === 504 || !isJsonResponse)
  ) {
    await new Promise((r) => window.setTimeout(r, 600));
    return requestJson<T>(url, options, useAdmin, retryCount + 1);
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    if (!isJsonResponse) {
      throw new Error(
        `[NON_JSON_RESPONSE] المسار ${url} أرجع HTTP ${res.status} بنوع (${contentType || 'غير معروف'}) بدلاً من JSON.`,
      );
    }
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch (parseErr) {
      const reason = parseErr instanceof Error ? parseErr.message : 'Invalid JSON';
      throw new Error(`[JSON_PARSE_ERROR] المسار ${url}: ${reason}`);
    }
  }

  if (!res.ok) {
    const code = typeof data['code'] === 'string' && data['code'] ? data['code'] : `HTTP_${res.status}`;
    const errMsg = typeof data['error'] === 'string' ? data['error'] : 'حدث خطأ أثناء تنفيذ الطلب.';
    if (res.status === 401 && useAdmin) {
      adminToken = null;
    }
    throw new Error(`[${code}] ${errMsg}`);
  }
  return data as T;
}

export const api = {
  // Public Storefront
  getStorefront(): Promise<StorefrontPayload> {
    return requestJson<StorefrontPayload>('/api/storefront');
  },

  validateOffer(
    code: string,
    subtotal: number,
  ): Promise<{
    offer: { code: string; title: string; discountType: string; discountValue: number };
    discountAmount: number;
  }> {
    return requestJson('/api/offers/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotal }),
    });
  },

  createOrder(payload: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    city?: string;
    address: string;
    notes?: string;
    offerCode?: string;
    items: Array<{ productId: string; quantity: number }>;
  }): Promise<{ order: Order }> {
    return requestJson<{ order: Order }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  sendContactMessage(payload: {
    name: string;
    phone?: string;
    email?: string;
    subject?: string;
    message: string;
  }): Promise<{ message: ContactMessage }> {
    return requestJson<{ message: ContactMessage }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Admin Auth
  getAdminAuthStatus(): Promise<AdminAuthStatus> {
    return requestJson<AdminAuthStatus>('/api/admin/auth/status', {}, true);
  },

  setupAdminPassword(password: string, confirmPassword: string): Promise<{ token: string }> {
    return requestJson<{ token: string }>('/api/admin/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ password, confirmPassword }),
    });
  },

  loginAdmin(password: string): Promise<{ token: string }> {
    return requestJson<{ token: string }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  logoutAdmin(): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>('/api/admin/auth/logout', { method: 'POST' }, true);
  },

  changeAdminPassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(
      '/api/admin/auth/change-password',
      { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) },
      true,
    );
  },

  // Admin Dashboard & Data
  getDashboard(): Promise<{ summary: AdminDashboardSummary }> {
    return requestJson<{ summary: AdminDashboardSummary }>('/api/admin/dashboard', {}, true);
  },

  async uploadImage(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('image', file);
    const headers = new Headers();
    if (adminToken) {
      headers.set('Authorization', `Bearer ${adminToken}`);
    }
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers,
      body: formData,
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string; code?: string };
    if (!res.ok || !data.url) {
      const code = typeof data.code === 'string' && data.code ? data.code : `HTTP_${res.status}`;
      throw new Error(`[${code}] ${data.error || 'تعذر رفع الصورة.'}`);
    }
    return data.url;
  },

  adminGetProducts(): Promise<{ products: Product[] }> {
    return requestJson<{ products: Product[] }>('/api/admin/products', {}, true);
  },

  adminCreateProduct(payload: Record<string, unknown>): Promise<{ product: Product }> {
    return requestJson<{ product: Product }>(
      '/api/admin/products',
      { method: 'POST', body: JSON.stringify(payload) },
      true,
    );
  },

  adminUpdateProduct(id: string, payload: Record<string, unknown>): Promise<{ product: Product }> {
    return requestJson<{ product: Product }>(
      `/api/admin/products/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      true,
    );
  },

  adminDeleteProduct(id: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(
      `/api/admin/products/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      true,
    );
  },

  adminGetCategories(): Promise<{ categories: Category[] }> {
    return requestJson<{ categories: Category[] }>('/api/admin/categories', {}, true);
  },

  adminCreateCategory(payload: Record<string, unknown>): Promise<{ category: Category }> {
    return requestJson<{ category: Category }>(
      '/api/admin/categories',
      { method: 'POST', body: JSON.stringify(payload) },
      true,
    );
  },

  adminUpdateCategory(id: string, payload: Record<string, unknown>): Promise<{ category: Category }> {
    return requestJson<{ category: Category }>(
      `/api/admin/categories/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      true,
    );
  },

  adminDeleteCategory(id: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(
      `/api/admin/categories/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      true,
    );
  },

  adminGetOrders(): Promise<{ orders: Order[] }> {
    return requestJson<{ orders: Order[] }>('/api/admin/orders', {}, true);
  },

  adminUpdateOrderStatus(id: string, status: OrderStatus): Promise<{ order: Order }> {
    return requestJson<{ order: Order }>(
      `/api/admin/orders/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      true,
    );
  },

  adminDeleteOrder(id: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(
      `/api/admin/orders/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      true,
    );
  },

  adminGetOffers(): Promise<{ offers: Offer[] }> {
    return requestJson<{ offers: Offer[] }>('/api/admin/offers', {}, true);
  },

  adminCreateOffer(payload: Record<string, unknown>): Promise<{ offer: Offer }> {
    return requestJson<{ offer: Offer }>(
      '/api/admin/offers',
      { method: 'POST', body: JSON.stringify(payload) },
      true,
    );
  },

  adminUpdateOffer(id: string, payload: Record<string, unknown>): Promise<{ offer: Offer }> {
    return requestJson<{ offer: Offer }>(
      `/api/admin/offers/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      true,
    );
  },

  adminDeleteOffer(id: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(
      `/api/admin/offers/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      true,
    );
  },

  adminGetMessages(): Promise<{ messages: ContactMessage[] }> {
    return requestJson<{ messages: ContactMessage[] }>('/api/admin/messages', {}, true);
  },

  adminMarkMessageRead(id: string, isRead: boolean): Promise<{ message: ContactMessage }> {
    return requestJson<{ message: ContactMessage }>(
      `/api/admin/messages/${encodeURIComponent(id)}/read`,
      { method: 'PATCH', body: JSON.stringify({ isRead }) },
      true,
    );
  },

  adminDeleteMessage(id: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(
      `/api/admin/messages/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      true,
    );
  },
};
