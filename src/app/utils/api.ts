import type {
  MenuItem,
  Order,
  OrderStatus,
  Reservation,
  RestaurantTable,
  UserProfile,
} from './mockDb';

export type {
  MenuItem,
  Order,
  OrderItem,
  OrderStatus,
  OrderType,
  Reservation,
  RestaurantTable,
  UserProfile,
} from './mockDb';

export type HeadersInit = Record<string, string> | [
  [string, string],
  ...[string, string][]
] | Headers;

const inMemoryStorage: Record<string, string> = {};
const CURRENT_USER_KEY = 'flavore_current_user';
const TOKEN_KEY = 'flavore_auth_token';
const CART_KEY = 'flavore_cart';

function getApiBaseUrl() {
  const configured = import.meta.env.VITE_API_URL;
  if (configured) return configured.replace(/\/$/, '');

  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return 'http://localhost:3001/api';
  }

  return '/api';
}

const API_BASE_URL = getApiBaseUrl();

const storage = {
  getItem(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return inMemoryStorage[key] || null;
    }
  },
  setItem(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      inMemoryStorage[key] = value;
    }
  },
  removeItem(key: string) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      delete inMemoryStorage[key];
    }
  },
};

function withQuery(path: string, query?: Record<string, string | number | undefined | null>) {
  if (!query) return path;

  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  });

  const queryString = params.toString();
  return queryString ? `${path}?${queryString}` : path;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = storage.getItem(TOKEN_KEY);
  const headers: HeadersInit = {
    ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
  };

  if (init?.headers) {
    const existingHeaders = init.headers as Record<string, string>;
    Object.assign(headers, existingHeaders);
  }

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let message = 'Request failed.';
    try {
      const payload = await response.json();
      if (payload?.error) message = payload.error;
    } catch {
      message = response.statusText || message;
    }

    throw new Error(message);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  getCurrentUser(): UserProfile | null {
    const user = storage.getItem(CURRENT_USER_KEY);
    return user ? JSON.parse(user) : null;
  },

  async login(email: string): Promise<UserProfile | null> {
    const response = await request<UserProfile & { token?: string; needsVerification?: boolean }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    
    if (!response) return null;

    if (response.token) {
      const { token, ...user } = response;
      storage.setItem(TOKEN_KEY, token);
      storage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
      return user as UserProfile;
    }
    
    storage.setItem(CURRENT_USER_KEY, JSON.stringify(response));
    return response as UserProfile;
  },

  async signup(email: string, fullName: string): Promise<{ needsVerification: boolean; message?: string }> {
    const response = await request<{ message?: string; needsVerification?: boolean }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, fullName }),
    });
    return { needsVerification: true, message: response?.message };
  },

  async verify(email: string, code: string): Promise<UserProfile | null> {
    const response = await request<UserProfile & { token?: string }>('/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
    
    if (!response) return null;

    if (response.token) {
      const { token, ...user } = response;
      storage.setItem(TOKEN_KEY, token);
      storage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
      return user as UserProfile;
    }
    
    storage.setItem(CURRENT_USER_KEY, JSON.stringify(response));
    return response as UserProfile;
  },

  async logout() {
    storage.removeItem(CURRENT_USER_KEY);
    storage.removeItem(TOKEN_KEY);
    try {
      await request<void>('/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error('Logout failed:', error);
    }
  },

  getMenu() {
    return request<MenuItem[]>('/menu');
  },

  saveMenuItem(item: MenuItem) {
    const method = item.id ? 'PUT' : 'POST';
    const path = item.id ? `/menu/${encodeURIComponent(item.id)}` : '/menu';
    return request<MenuItem>(path, {
      method,
      body: JSON.stringify(item),
    });
  },

  deleteMenuItem(id: string) {
    return request<void>(`/menu/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  getOrders(email?: string) {
    return request<Order[]>(withQuery('/orders', { email }));
  },

  placeOrder(orderData: Omit<Order, 'id' | 'status' | 'created_at' | 'estimatedDelivery'>) {
    return request<Order>('/orders', {
      method: 'POST',
      body: JSON.stringify(orderData),
    });
  },

  updateOrderStatus(id: string, status: OrderStatus) {
    return request<Order>(`/orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  getReservations(email?: string) {
    return request<Reservation[]>(withQuery('/reservations', { email }));
  },

  createReservation(resData: Omit<Reservation, 'id' | 'status' | 'created_at'>) {
    return request<Reservation>('/reservations', {
      method: 'POST',
      body: JSON.stringify(resData),
    });
  },

  updateReservation(id: string, updates: Partial<Reservation>) {
    return request<Reservation>(`/reservations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  updateReservationStatus(id: string, status: Reservation['status'], tableId?: string) {
    return request<Reservation>(`/reservations/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, tableId }),
    });
  },

  getTables() {
    return request<RestaurantTable[]>('/tables');
  },

  saveTable(table: RestaurantTable) {
    const method = table.id ? 'PUT' : 'POST';
    const path = table.id ? `/tables/${encodeURIComponent(table.id)}` : '/tables';
    return request<RestaurantTable>(path, {
      method,
      body: JSON.stringify(table),
    });
  },

  deleteTable(id: string) {
    return request<void>(`/tables/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  getAvailableTables(date: string, time: string, guests: number) {
    return request<RestaurantTable[]>(withQuery('/tables/available', { date, time, guests }));
  },

  getCart(): { menuItem: MenuItem; quantity: number }[] {
    const cart = storage.getItem(CART_KEY);
    return cart ? JSON.parse(cart) : [];
  },

  setCart(cart: { menuItem: MenuItem; quantity: number }[]) {
    storage.setItem(CART_KEY, JSON.stringify(cart));
  },
};
