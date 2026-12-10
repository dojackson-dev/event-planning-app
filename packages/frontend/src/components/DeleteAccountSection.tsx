'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2, AlertTriangle } from 'lucide-react'
import api from '@/lib/api'

const SESSION_KEYS = [
  'access_token', 'refresh_token', 'user', 'user_roles', 'active_role', 'user_role', 'owner_account_id',
]

/**
 * Danger-zone card that permanently deletes the signed-in login (DELETE /auth/account).
 * A login can hold several roles, so the copy says everything on it goes.
 */
export default function DeleteAccountSection() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  const handleDelete = async () => {
    if (confirmText !== 'DELETE') {
      setError('Please type DELETE to confirm.')
      return
    }
    setDeleting(true)
    setError('')
    try {
      await api.delete('/auth/account')
      SESSION_KEYS.forEach(k => localStorage.removeItem(k))
      router.push('/')
    } catch (err: any) {
      const detail = err?.response?.data?.message
      setError((Array.isArray(detail) ? detail.join(' ') : detail) || 'Failed to delete your account. Please try again.')
      setDeleting(false)
    }
  }

  return (
    <section className="bg-white rounded-xl border border-red-200 p-6" aria-labelledby="delete-account-heading">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
        <div>
          <h2 id="delete-account-heading" className="font-semibold text-red-700">Delete account</h2>
          <p className="text-sm text-gray-600 mt-1">
            This permanently deletes your EventEcos login and cannot be undone. If you also have a vendor,
            promoter, artist or other profile on this login, that is deleted too.
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Shifts and pay records your venues already hold stay with them for their payroll history.
          </p>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700"
        >
          <Trash2 className="w-4 h-4" /> I understand, delete my account
        </button>
      ) : (
        <div className="mt-4 bg-gray-50 border border-gray-200 rounded-xl p-4">
          <label htmlFor="delete-confirm" className="block text-sm text-gray-700 mb-2">
            To confirm, type <strong className="font-mono">DELETE</strong> below:
          </label>
          <input
            id="delete-confirm"
            type="text"
            value={confirmText}
            onChange={e => setConfirmText(e.target.value)}
            placeholder="Type DELETE to confirm"
            autoComplete="off"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-red-400 focus:border-red-400 mb-3"
          />
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => { setOpen(false); setConfirmText(''); setError('') }}
              className="px-4 py-2 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting || confirmText !== 'DELETE'}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-4 h-4" /> {deleting ? 'Deleting…' : 'Permanently delete account'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
