import axios from 'axios'
export const api = axios.create({baseURL:import.meta.env.VITE_API_URL || '/api'})
export function errorMessage(e:unknown) {
  if (axios.isAxiosError(e)) {
    const msg = e.response?.data?.message
    return Array.isArray(msg) ? msg.join(', ') : msg || 'Unable to reach the rental service.'
  }
  return e instanceof Error ? e.message : 'Something went wrong.'
}
