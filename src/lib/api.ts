import Constants from 'expo-constants';
import { File as ExpoFile } from 'expo-file-system';
import { Platform } from 'react-native';

import {
  classifyClientFetchError,
  ensureImageFilename,
  getHttpErrorMessage,
  resolveApiBaseUrl,
} from './core';
import type {
  CoffeeShop,
  Order,
  OrderStatus,
  PaginatedResponse,
  Product,
  User,
} from './types';

export const API_BASE_URL = resolveApiBaseUrl(
  process.env.EXPO_PUBLIC_API_URL,
  Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost,
  Platform.OS
);

const JSON_TIMEOUT_MS = 12000;
const UPLOAD_TIMEOUT_MS = 30000;

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export interface PickedImageAsset {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
}

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string> = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

interface ApiFetchOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  token?: string | null;
  body?: Record<string, unknown> | FormData;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { method = 'GET', token, body } = options;
  const isFormData =
    typeof FormData !== 'undefined' && body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const timeoutMs = isFormData ? UPLOAD_TIMEOUT_MS : JSON_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      signal: controller.signal,
      body: body
        ? isFormData
          ? (body as FormData)
          : JSON.stringify(body)
        : undefined,
    });
  } catch (err) {
    throw new ApiError(
      0,
      classifyClientFetchError(
        err,
        API_BASE_URL,
        controller.signal.aborted,
        timeoutMs
      )
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const rawText = await response.text();
  let payload: Record<string, unknown> = {};

  if (rawText) {
    try {
      payload = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      payload = {};
    }
  }

  if (!response.ok) {
    const fieldErrors: Record<string, string> = {};
    const rawErrors = payload.errors as Record<string, string[]> | undefined;

    if (rawErrors && typeof rawErrors === 'object') {
      for (const [key, messages] of Object.entries(rawErrors)) {
        if (Array.isArray(messages) && messages.length > 0) {
          fieldErrors[key] = String(messages[0]);
        }
      }
    }

    const serverMessage =
      (typeof payload.message === 'string' && payload.message) ||
      (typeof payload.error === 'string' && payload.error) ||
      null;

    if (response.status === 401 && token && unauthorizedHandler) {
      unauthorizedHandler();
    }

    throw new ApiError(
      response.status,
      getHttpErrorMessage(response.status, serverMessage),
      fieldErrors
    );
  }

  return payload as T;
}

export async function appendImageToFormData(
  formData: FormData,
  field: string,
  asset: PickedImageAsset
): Promise<void> {
  const { filename, mimeType } = ensureImageFilename(
    asset.fileName,
    asset.uri,
    asset.mimeType
  );

  try {
    if (Platform.OS === 'web') {
      const blob = await (await fetch(asset.uri)).blob();
      formData.append(field, blob, filename);
      return;
    }

    const bytes = await new ExpoFile(asset.uri).bytes();
    // expo/fetch's convertFormDataAsync reads `.bytes()` rather than RN's `{ uri }` object.
    formData.append(field, {
      name: filename,
      type: mimeType,
      bytes: async () => bytes,
    } as unknown as Blob);
  } catch {
    throw new ApiError(
      0,
      'Could not read the selected image. Please try another photo.'
    );
  }
}

export interface ShopPayload {
  name: string;
  description: string;
  city: string;
  address: string;
  phone?: string;
  email?: string;
  website?: string;
  image?: PickedImageAsset | null;
}

export interface ProductPayload {
  coffee_shop_id: number;
  name: string;
  description?: string;
  price: string;
  image?: PickedImageAsset | null;
}

async function buildShopFormData(
  payload: ShopPayload,
  isUpdate: boolean
): Promise<FormData> {
  const form = new FormData();
  if (isUpdate) {
    form.append('_method', 'PUT');
  }
  form.append('name', payload.name.trim());
  form.append('description', payload.description.trim());
  form.append('city', payload.city.trim());
  form.append('address', payload.address.trim());
  if (payload.phone?.trim()) {
    form.append('phone', payload.phone.trim());
  }
  if (payload.email?.trim()) {
    form.append('email', payload.email.trim());
  }
  if (payload.website?.trim()) {
    form.append('website', payload.website.trim());
  }
  if (payload.image) {
    await appendImageToFormData(form, 'image', payload.image);
  }
  return form;
}

async function buildProductFormData(
  payload: ProductPayload,
  isUpdate: boolean
): Promise<FormData> {
  const form = new FormData();
  if (isUpdate) {
    form.append('_method', 'PUT');
  }
  form.append('coffee_shop_id', String(payload.coffee_shop_id));
  form.append('name', payload.name.trim());
  form.append('price', payload.price.trim());
  if (payload.description?.trim()) {
    form.append('description', payload.description.trim());
  }
  if (payload.image) {
    await appendImageToFormData(form, 'image', payload.image);
  }
  return form;
}

export const authApi = {
  login: (email: string, password: string) =>
    apiFetch<{ access_token: string; token_type: string }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  register: (
    name: string,
    email: string,
    password: string,
    password_confirmation: string
  ) =>
    apiFetch<{ access_token: string; token_type: string }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: { name, email, password, password_confirmation },
      }
    ),

  me: (token: string) => apiFetch<User>('/api/me', { token }),

  logout: (token: string) =>
    apiFetch<void>('/api/logout', { method: 'POST', token }),
};

export const feedApi = {
  listShops: (params: { search?: string; city?: string; page?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.search?.trim()) {
      query.set('search', params.search.trim());
    }
    if (params.city?.trim()) {
      query.set('city', params.city.trim());
    }
    if (params.page && params.page > 1) {
      query.set('page', String(params.page));
    }
    const qs = query.toString();
    return apiFetch<PaginatedResponse<CoffeeShop>>(
      `/api/feed/coffee-shops${qs ? `?${qs}` : ''}`
    );
  },

  getShop: (id: number) =>
    apiFetch<CoffeeShop>(`/api/feed/coffee-shops/${id}`),
};

function buildShopJson(payload: ShopPayload): Record<string, unknown> {
  const data: Record<string, unknown> = {
    name: payload.name.trim(),
    description: payload.description.trim(),
    city: payload.city.trim(),
    address: payload.address.trim(),
  };
  if (payload.phone?.trim()) {
    data.phone = payload.phone.trim();
  }
  if (payload.email?.trim()) {
    data.email = payload.email.trim();
  }
  if (payload.website?.trim()) {
    data.website = payload.website.trim();
  }
  return data;
}

function buildProductJson(payload: ProductPayload): Record<string, unknown> {
  const data: Record<string, unknown> = {
    coffee_shop_id: payload.coffee_shop_id,
    name: payload.name.trim(),
    price: payload.price.trim(),
  };
  if (payload.description?.trim()) {
    data.description = payload.description.trim();
  }
  return data;
}

export const shopApi = {
  listMine: (token: string) =>
    apiFetch<PaginatedResponse<CoffeeShop>>('/api/coffee-shops', { token }),

  getMine: (token: string, id: number) =>
    apiFetch<CoffeeShop>(`/api/coffee-shops/${id}`, { token }),

  create: async (token: string, payload: ShopPayload) => {
    if (!payload.image) {
      return apiFetch<CoffeeShop>('/api/coffee-shops', {
        method: 'POST',
        token,
        body: buildShopJson(payload),
      });
    }
    const body = await buildShopFormData(payload, false);
    return apiFetch<CoffeeShop>('/api/coffee-shops', {
      method: 'POST',
      token,
      body,
    });
  },

  update: async (token: string, id: number, payload: ShopPayload) => {
    if (!payload.image) {
      return apiFetch<CoffeeShop>(`/api/coffee-shops/${id}`, {
        method: 'PUT',
        token,
        body: buildShopJson(payload),
      });
    }
    const body = await buildShopFormData(payload, true);
    return apiFetch<CoffeeShop>(`/api/coffee-shops/${id}`, {
      method: 'POST',
      token,
      body,
    });
  },

  remove: (token: string, id: number) =>
    apiFetch<void>(`/api/coffee-shops/${id}`, { method: 'DELETE', token }),
};

export const productApi = {
  listByShop: (token: string, coffeeShopId: number) =>
    apiFetch<PaginatedResponse<Product>>(
      `/api/products?coffee_shop_id=${coffeeShopId}`,
      { token }
    ),

  getMine: (token: string, id: number) =>
    apiFetch<Product>(`/api/products/${id}`, { token }),

  create: async (token: string, payload: ProductPayload) => {
    if (!payload.image) {
      return apiFetch<Product>('/api/products', {
        method: 'POST',
        token,
        body: buildProductJson(payload),
      });
    }
    const body = await buildProductFormData(payload, false);
    return apiFetch<Product>('/api/products', {
      method: 'POST',
      token,
      body,
    });
  },

  update: async (token: string, id: number, payload: ProductPayload) => {
    if (!payload.image) {
      return apiFetch<Product>(`/api/products/${id}`, {
        method: 'PUT',
        token,
        body: buildProductJson(payload),
      });
    }
    const body = await buildProductFormData(payload, true);
    return apiFetch<Product>(`/api/products/${id}`, {
      method: 'POST',
      token,
      body,
    });
  },

  remove: (token: string, id: number) =>
    apiFetch<void>(`/api/products/${id}`, { method: 'DELETE', token }),
};

export const orderApi = {
  listMine: (token: string, status?: OrderStatus) => {
    const qs = status ? `?status=${status}` : '';
    return apiFetch<PaginatedResponse<Order>>(`/api/orders${qs}`, { token });
  },

  getOne: (token: string, id: number) =>
    apiFetch<Order>(`/api/orders/${id}`, { token }),

  place: (
    token: string,
    payload: {
      coffee_shop_id: number;
      notes?: string;
      items: { product_id: number; quantity: number }[];
    }
  ) =>
    apiFetch<Order>('/api/orders', {
      method: 'POST',
      token,
      body: payload,
    }),

  cancel: (token: string, id: number) =>
    apiFetch<Order>(`/api/orders/${id}/cancel`, {
      method: 'PATCH',
      token,
    }),
};

export const shopOrderApi = {
  listForShop: (token: string, shopId: number, status?: OrderStatus) => {
    const qs = status ? `?status=${status}` : '';
    return apiFetch<PaginatedResponse<Order>>(
      `/api/coffee-shops/${shopId}/orders${qs}`,
      { token }
    );
  },

  updateStatus: (
    token: string,
    shopId: number,
    orderId: number,
    status: OrderStatus
  ) =>
    apiFetch<Order>(`/api/coffee-shops/${shopId}/orders/${orderId}`, {
      method: 'PATCH',
      token,
      body: { status },
    }),
};
