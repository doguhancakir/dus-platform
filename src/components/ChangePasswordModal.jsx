import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, KeyRound, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

// Her kullanıcı kendi şifresini değiştirir (mevcut şifreyle doğrulanır, change_own_password RPC)
export default function ChangePasswordModal({ onClose }) {
  const { user, refreshPasswordSig } = useAuth()
  const [oldPw, setOldPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [newPw2, setNewPw2] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  async function save(e) {
    e.preventDefault()
    setErr('')
    if (!oldPw) { setErr('Mevcut şifreni gir'); return }
    if (newPw.length < 4) { setErr('Yeni şifre en az 4 karakter olmalı'); return }
    if (newPw !== newPw2) { setErr('Yeni şifreler aynı değil'); return }
    if (newPw === oldPw) { setErr('Yeni şifre eskisiyle aynı'); return }
    setSaving(true)
    const { error } = await supabase.rpc('change_own_password', {
      p_user_id: user.id, p_old_password: oldPw, p_new_password: newPw,
    })
    setSaving(false)
    if (error) {
      const m = `${error.code} ${error.message}`
      if (/hatalı/i.test(m)) setErr('Mevcut şifre hatalı')
      else if (/PGRST202|function|schema cache/i.test(m)) setErr('Bu özellik henüz kurulmadı, yöneticiye haber ver')
      else setErr(error.message || 'Şifre değiştirilemedi')
      return
    }
    await refreshPasswordSig()
    toast.success('Şifren değişti — diğer cihazlardaki oturumlar kapanacak')
    onClose()
  }

  const inputStyle = { background: '#0a1628', border: '1px solid #1e3555', color: '#e1e5ec' }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }} onClick={onClose}>
      <form
        onSubmit={save}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-sm p-5 space-y-3"
        style={{ background: '#0d1e35', border: '1px solid #1e3050', borderLeft: '3px solid #0891b2' }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-bebas text-xl text-white tracking-widest flex items-center gap-2"><KeyRound size={16} color="#0891b2" /> ŞİFREMİ DEĞİŞTİR</h2>
          <button type="button" onClick={onClose} className="p-1 text-gray-500 hover:text-white" aria-label="Kapat"><X size={16} /></button>
        </div>
        <p className="text-[12px]" style={{ color: '#6b7a8f' }}>Kullanıcı: <span style={{ color: '#0891b2' }}>{user.nickname}</span></p>
        <input type="password" autoComplete="current-password" placeholder="Mevcut şifre" value={oldPw} onChange={e => setOldPw(e.target.value)} className="w-full px-3 py-2 text-sm outline-none" style={inputStyle} autoFocus />
        <input type="password" autoComplete="new-password" placeholder="Yeni şifre (en az 4 karakter)" value={newPw} onChange={e => setNewPw(e.target.value)} className="w-full px-3 py-2 text-sm outline-none" style={inputStyle} />
        <input type="password" autoComplete="new-password" placeholder="Yeni şifre (tekrar)" value={newPw2} onChange={e => setNewPw2(e.target.value)} className="w-full px-3 py-2 text-sm outline-none" style={inputStyle} />
        {err && <p className="text-[12px]" style={{ color: '#f87171' }}>{err}</p>}
        <button type="submit" disabled={saving} className="w-full py-2.5 font-bebas tracking-widest text-white flex items-center justify-center gap-2" style={{ background: '#0891b2', opacity: saving ? 0.6 : 1 }}>
          {saving && <Loader2 size={14} className="animate-spin" />} KAYDET
        </button>
      </form>
    </div>,
    document.body,
  )
}
