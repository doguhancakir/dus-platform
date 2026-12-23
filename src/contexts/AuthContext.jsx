import React, { createContext, useContext, useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import bcrypt from 'bcryptjs'

const AuthContext = createContext(null)

// Oturum, girişteki şifrenin izini (hash'in sonu) taşır. Şifre değişince (kullanıcı kendisi
// ya da admin) eski cihazlardaki oturumlar bir sonraki açılışta/odaklanmada kapanır.
const pwSig = (hash) => (hash || '').slice(-20)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // LocalStorage'dan kullanıcıyı yükle
    const stored = localStorage.getItem('dus_user')
    if (stored) {
      try {
        const u = JSON.parse(stored)
        if (u.pw_sig) setUser(u)
        else localStorage.removeItem('dus_user') // şifre izi olmayan eski oturum → bir kez yeniden giriş
      } catch {
        localStorage.removeItem('dus_user')
      }
    }
    setLoading(false)
  }, [])

  // Şifre değiştiyse ya da kullanıcı silindiyse oturumu kapat (açılışta ve sekmeye dönünce)
  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    async function check() {
      const { data, error } = await supabase.from('users').select('password_hash').eq('id', user.id).maybeSingle()
      if (cancelled || error) return // bağlantı hatasında oturumu bozma
      if (!data || pwSig(data.password_hash) !== user.pw_sig) logout()
    }
    check()
    const onFocus = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onFocus)
    return () => { cancelled = true; document.removeEventListener('visibilitychange', onFocus) }
  }, [user?.id, user?.pw_sig])

  async function login(nickname, password) {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('nickname', nickname.trim())
      .maybeSingle()

    if (error) throw new Error('Sunucu hatası, tekrar dene')
    if (!data) throw new Error('Kullanıcı bulunamadı')

    const valid = await bcrypt.compare(password, data.password_hash)
    if (!valid) {
      throw new Error('Şifre hatalı')
    }

    const userObj = {
      id: data.id,
      nickname: data.nickname,
      is_admin: data.is_admin,
      pw_sig: pwSig(data.password_hash),
    }
    setUser(userObj)
    localStorage.setItem('dus_user', JSON.stringify(userObj))
    return userObj
  }

  function logout() {
    setUser(null)
    localStorage.removeItem('dus_user')
  }

  // Kendi şifresini değiştiren kullanıcının bu cihazdaki oturumu açık kalsın
  async function refreshPasswordSig() {
    if (!user?.id) return
    const { data } = await supabase.from('users').select('password_hash').eq('id', user.id).maybeSingle()
    if (!data) return
    const next = { ...user, pw_sig: pwSig(data.password_hash) }
    setUser(next)
    localStorage.setItem('dus_user', JSON.stringify(next))
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshPasswordSig }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
