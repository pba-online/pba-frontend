import axios from 'axios'

const configuredBaseURL = import.meta.env.VITE_API_BASE_URL
const productionApiURL = 'https://pba-backend-1.onrender.com/api'
const useProductionApiURL =
  import.meta.env.PROD && configuredBaseURL?.startsWith('/')

export function getApiErrorMessage(error, fallback) {
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return 'The API request timed out. Check your connection and try again.'
  }
  if (!error?.response) {
    return 'Unable to reach the API. Check your network connection, API server, and CORS configuration.'
  }
  return error.response.data?.message || fallback
}

const api = axios.create({
  baseURL: useProductionApiURL
    ? productionApiURL
    : configuredBaseURL || (import.meta.env.DEV ? '/api' : productionApiURL),
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      const path = window.location.pathname
      if (path.startsWith('/admin') || path.startsWith('/team')) {
        window.location.href = '/'
      }
    }
    return Promise.reject(error)
  }
)

export default api
