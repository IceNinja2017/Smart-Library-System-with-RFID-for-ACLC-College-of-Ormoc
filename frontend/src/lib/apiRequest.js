
import { supabase } from './supabase'

const API_URL = import.meta.env.VITE_API_URL

export async function apiRequest(endpoint, options = {}) {
  if (!API_URL) {
    throw new Error('VITE_API_URL is not configured.')
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()

  if (sessionError) {
    throw new Error(sessionError.message)
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(session?.access_token
        ? { Authorization: `Bearer ${session.access_token}` }
        : {}),
      ...options.headers,
    },
  })

  const responseText = await response.text()

  let data = {}

  try {
    data = responseText ? JSON.parse(responseText) : {}
  } catch {
    data = { message: responseText }
  }

  if (!response.ok) {
    throw new Error(
      data.message || data.error || 'Something went wrong.'
    )
  }

  return data
}