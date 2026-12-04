import { createContext, useContext, useEffect, useState } from 'react'
import { getProfile, loginRequest, logoutRequest } from '../api/auth'
import { TOKEN_KEY, USER_KEY } from '../api/client'
import { isAdminUser } from '../utils/format'

const AuthContext = createContext(null)

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY))
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)
  const [checking, setChecking] = useState(Boolean(localStorage.getItem(TOKEN_KEY)))

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    getProfile()
      .then((profile) => {
        setUser(profile)
        localStorage.setItem(USER_KEY, JSON.stringify(profile))
      })
      .catch(() => {
        // 401 is handled by Axios interceptor; keep stored user on transient offline errors
      })
      .finally(() => setChecking(false))
  }, [])

  async function login(username, password) {
    const data = await loginRequest(username, password)
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(USER_KEY, JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  function updateUser(profile) {
    setUser(profile)
    localStorage.setItem(USER_KEY, JSON.stringify(profile))
  }

  async function logout() {
    try {
      if (localStorage.getItem(TOKEN_KEY)) {
        await logoutRequest()
      }
    } catch {
      // Clear browser session even if token was already expired
    } finally {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      setUser(null)
    }
  }

  const isAdmin = isAdminUser(user)
  const isFaculty = Boolean(user && user.role === 'FACULTY' && !isAdmin)
  const isStudent = Boolean(user && !isAdmin && !isFaculty)

  const value = {
    user,
    checking,
    login,
    logout,
    updateUser,
    isAdmin,
    isFaculty,
    isStudent,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
