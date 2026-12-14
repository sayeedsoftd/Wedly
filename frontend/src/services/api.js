import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export function resolveMediaUrl(rawUrl) {
  if (!rawUrl) return ''
  if (/^(https?:|data:|blob:)/i.test(rawUrl)) return rawUrl
  if (rawUrl.startsWith('/api/') && /^https?:\/\//i.test(API_BASE_URL)) {
    const backendOrigin = API_BASE_URL.replace(/\/api\/?$/, '')
    return `${backendOrigin}${rawUrl}`
  }
  return rawUrl
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export function reportClientError(category, message) {
  if (typeof window === 'undefined' || !message) return
  try {
    const payload = {
      category: String(category || 'runtime').slice(0, 40),
      message: String(message).slice(0, 280),
      path: window.location?.pathname?.slice(0, 150) || '/',
    }
    fetch(`${API_BASE_URL}/public/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // non-blocking
  }
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('wedly_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    // Let the browser set multipart/form-data with exact boundary and allow longer upload time on free tiers
    delete config.headers['Content-Type']
    config.timeout = Math.max(config.timeout || 0, 60000)
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const reqUrl = error?.config?.url || ''
    const isAuthAttempt =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/google')

    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem('wedly_token')
    }
    if (status >= 500 && !reqUrl.includes('/client-errors')) {
      reportClientError('api', `HTTP ${status} on ${reqUrl}`)
    }
    return Promise.reject(error)
  }
)

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.detail ||
    error?.message ||
    fallback
  )
}

export default api
