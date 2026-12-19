import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react'

import type { ReactNode } from 'react'
import type { User } from '../types'
import { authApi } from '../services/api'

interface AuthContextType {
  user: User | null
  loading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  register: (
    name: string,
    email: string,
    password: string,
  ) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
)

export function AuthProvider({
  children,
}: {
  children: ReactNode
}) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // Restore authentication when the website loads.
  useEffect(() => {
    async function restoreSession() {
      const token = localStorage.getItem('skilltrack_token')

      if (!token) {
        setLoading(false)
        return
      }

      try {
        const response = await authApi.me()
        setUser(response.data.user)
      } catch {
        localStorage.removeItem('skilltrack_token')
        setUser(null)
      } finally {
        setLoading(false)
      }
    }

    void restoreSession()
  }, [])

  // Log in an existing user.
  async function login(email: string, password: string) {
    const response = await authApi.login(email, password)

    localStorage.setItem(
      'skilltrack_token',
      response.data.token,
    )

    setUser(response.data.user)
  }

  // Register a new user.
  async function register(
    name: string,
    email: string,
    password: string,
  ) {
    const response = await authApi.register(
      name,
      email,
      password,
    )

    localStorage.setItem(
      'skilltrack_token',
      response.data.token,
    )

    setUser(response.data.user)
  }

  // Log out the current user.
  function logout() {
    localStorage.removeItem('skilltrack_token')
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: user !== null,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// Access authentication from any React component.
export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth must be used within an AuthProvider',
    )
  }

  return context
}