import { DEFAULT_BASE_URL } from './config.js';

export const getBaseUrl = () => localStorage.getItem('baseUrl') || DEFAULT_BASE_URL;
export const setBaseUrl = (url) => localStorage.setItem('baseUrl', url.replace(/\/+$/, ''));
export const getToken = () => sessionStorage.getItem('token');
export const setToken = (token) => sessionStorage.setItem('token', token);
export const clearToken = () => sessionStorage.removeItem('token');

const ERRORS = {
  400: 'درخواست نامعتبر است.',
  401: 'نشست منقضی شده است؛ دوباره وارد شوید.',
  404: 'این آدرس پیدا نشد.',
  415: 'قالب درخواست پشتیبانی نمی‌شود.',
  500: 'خطای داخلی سرور. کمی بعد دوباره تلاش کنید.',
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (auth) headers.Authorization = `Bearer ${getToken()}`;

  let response;
  try {
    response = await fetch(getBaseUrl() + path, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'ارتباط با سرور برقرار نشد. شبکه و آدرس سرور را بررسی کنید.');
  }
  if (!response.ok) {
    throw new ApiError(response.status, ERRORS[response.status] || `خطای سرور (${response.status})`);
  }
  try {
    return await response.json();
  } catch {
    throw new ApiError(response.status, 'پاسخ سرور قابل خواندن نیست.');
  }
}
