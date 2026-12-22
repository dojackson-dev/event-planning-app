'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AlertCircle, CalendarClock, Loader2, LogOut } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import api from '@/lib/api'
import RoleSwitcher from '@/components/RoleSwitcher'
import DeleteAccountSection from '@/components/DeleteAccountSection'

type ShiftStatus = 'scheduled' | 'clocked_in' | 'submitted' | 'approved' | 'paid' | 'cancelled'

interface MyShift {
  id: string
  venue_name: string
  title: string
  event_name: string | null
  shift_date: string
  start_time: string | null
  end_time: string | null
  status: ShiftStatus
  pay_type: 'hourly' | 'flat'
  rate: number | string
  approved_amount: number | string | null
  clock_token: string
}

const STATUS: Record<ShiftStatus, { label: string; color: string }> = {
  scheduled:  { label: 'Scheduled',  color: 'bg-blue-100 text-blue-700' },
  clocked_in: { label: 'Clocked in', color: 'bg-green-100 text-green-700' },
  submitted:  { label: 'Hours sent', color: 'bg-amber-100 text-amber-700' },
  approved:   { label: 'Approved',   color: 'bg-teal-100 text-teal-700' },
  paid:       { label: 'Paid',       color: 'bg-gray-100 text-gray-700' },
  cancelled:  { label: 'Cancelled',  color: 'bg-gray-100 text-gray-500' },
}

const fmtDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
const fmtTime = (t: string | null) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}
const money = (n: number | string) => `$${Number(n).toFixed(2)}`
const isActive = (s: MyShift) => s.status === 'scheduled' || s.status === 'clocked_in'

function ShiftCard({ shift }: { shift: MyShift }) {
  const status = STATUS[shift.status] ?? STATUS.scheduled
  const today = new Date().toLocaleDateString('en-CA')
  const pay = shift.approved_amount != null
    ? `${money(shift.approved_amount)} approved`
    : shift.pay_type === 'hourly' ? `${money(shift.rate)}/hr` : `${money(shift.rate)} flat`

  return (
    <li className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-semibold text-gray-900">{shift.title}</p>
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${status.color}`}>{status.label}</span>
        </div>
        <p className="text-sm text-gray-600">
          {shift.venue_name}{shift.event_name ? ` · ${shift.event_name}` : ''}
        </p>
        <p className="text-sm text-gray-500">
          {fmtDate(shift.shift_date)}
          {shift.start_time && ` · ${fmtTime(shift.start_time)}`}
          {shift.end_time && ` – ${fmtTime(shift.end_time)}`}
          {` · ${pay}`}
        </p>
      </div>
      {isActive(shift) && (
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/clock/${shift.clock_token}`}
            className="inline-flex items-center justify-center px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold rounded-lg"
          >
            {shift.status === 'clocked_in' ? 'Clock out' : 'Clock in'}
          </Link>
          {shift.pay_type === 'hourly' && shift.shift_date < today && (
            <Link
              href={`/clock/${shift.clock_token}`}
              className="inline-flex items-center justify-center px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-lg"
            >
              Enter hours
            </Link>
          )}
        </div>
      )}
    </li>
  )
}

export default function StaffPage() {
  const { user, loading: authLoading, logout } = useAuth()
  const router = useRouter()
  const [shifts, setShifts] = useState<MyShift[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/staff-pay/me/shifts')
      setShifts(res.data?.shifts ?? [])
    } catch {
      setError('We could not load your shifts. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!user) { router.push('/login'); return }
    load()
  }, [authLoading, user, router, load])

  const current = shifts.filter(isActive).sort((a, b) => a.shift_date.localeCompare(b.shift_date))
  const history = shifts.filter(s => !isActive(s))

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <header className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <CalendarClock className="w-6 h-6 text-teal-600" /> My shifts
            </h1>
            {user && <p className="text-sm text-gray-500">Signed in as {user.firstName || user.email}</p>}
          </div>
          <div className="flex items-center gap-2">
            <RoleSwitcher variant="banner" />
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-lg"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </header>

        {loading ? (
          <div className="flex justify-center py-16 text-gray-400">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading your shifts…
          </div>
        ) : error ? (
          <div role="alert" className="bg-white rounded-xl border border-red-200 p-6 text-center">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
            <p className="text-gray-700 mb-3">{error}</p>
            <button type="button" onClick={load} className="px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-lg">
              Try again
            </button>
          </div>
        ) : shifts.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-600">
            <p className="font-medium text-gray-900">No shifts on this account yet</p>
            <p className="text-sm mt-2">
              Open the shift link your venue texted you while you are signed in, and tap
              &ldquo;Add to my account&rdquo;. Or ask the venue to add <strong>{user?.email}</strong> to your staff entry.
            </p>
          </div>
        ) : (
          <>
            <section aria-labelledby="current-shifts">
              <h2 id="current-shifts" className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Upcoming and active</h2>
              {current.length === 0
                ? <p className="text-sm text-gray-500">Nothing scheduled right now.</p>
                : <ul className="space-y-2">{current.map(s => <ShiftCard key={s.id} shift={s} />)}</ul>}
            </section>
            {history.length > 0 && (
              <section aria-labelledby="past-shifts">
                <h2 id="past-shifts" className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">History</h2>
                <ul className="space-y-2">{history.map(s => <ShiftCard key={s.id} shift={s} />)}</ul>
              </section>
            )}
          </>
        )}

        <DeleteAccountSection />
      </div>
    </main>
  )
}
