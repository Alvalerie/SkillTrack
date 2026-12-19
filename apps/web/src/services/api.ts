import type {
  ApiResponse,
  AuthResponse,
  Course,
  Enrollment,
  User,
} from '../types'

const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://localhost:4000/api'

// Reusable function for sending API requests.
async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = localStorage.getItem('skilltrack_token')

  const headers = new Headers(options.headers)

  headers.set('Content-Type', 'application/json')

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  })

  const result = await response.json()

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message || 'Something went wrong',
    )
  }

  return result as T
}

// Authentication API
export const authApi = {
  register(name: string, email: string, password: string) {
    return request<ApiResponse<AuthResponse>>(
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      },
    )
  },

  login(email: string, password: string) {
    return request<ApiResponse<AuthResponse>>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
    )
  },

  me() {
    return request<ApiResponse<{ user: User }>>(
      '/auth/me',
    )
  },
}

// Course API
export const courseApi = {
  getAll() {
    return request<ApiResponse<Course[]>>('/courses')
  },

  getById(id: string) {
    return request<ApiResponse<Course>>(
      `/courses/${id}`,
    )
  },
}

// Enrollment API
export const enrollmentApi = {
  enroll(courseId: string) {
    return request<ApiResponse<Enrollment>>(
      '/enrollments',
      {
        method: 'POST',
        body: JSON.stringify({ courseId }),
      },
    )
  },

  getMyEnrollments() {
    return request<ApiResponse<Enrollment[]>>(
      '/enrollments/me',
    )
  },

  updateProgress(id: string, progressPercent: number) {
    return request<ApiResponse<Enrollment>>(
      `/enrollments/${id}/progress`,
      {
        method: 'PATCH',
        body: JSON.stringify({ progressPercent }),
      },
    )
  },

  withdraw(id: string) {
    return request<{
      success: boolean
      message: string
    }>(`/enrollments/${id}`, {
      method: 'DELETE',
    })
  },
}