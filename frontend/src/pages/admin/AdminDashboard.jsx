
import { useCallback, useEffect, useState } from 'react'
import {
  BookOpen,
  BookMarked,
  Clock3,
  Users,
  ArrowRight,
  Radio,
  Activity,
  ClipboardCheck,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import StatCard from '../../components/StatCard'
import { socket } from '../../lib/socket'
import { apiRequest } from '../../lib/apiRequest'

const API_URL = import.meta.env.VITE_API_URL

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalCopies: 0,
    currentlyBorrowed: 0,
    overdueLoans: 0,
    registeredMembers: 0,
  })

  const [recentActivity, setRecentActivity] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [rfidConnected, setRfidConnected] = useState(null)

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const [
        booksResponse,
        membersResponse,
        overdueResponse,
        dashboardResponse,
      ] = await Promise.all([
        apiRequest('/books'),
        apiRequest('/profiles/members'),
        apiRequest('/borrow/overdue'),
        apiRequest('/borrow/dashboard-summary'),
      ])

      const books = booksResponse.data || []
      const members = Array.isArray(membersResponse)
        ? membersResponse
        : []

      const totalCopies = books.reduce((total, book) => {
        return total + (book._count?.copies || book.copies?.length || 0)
      }, 0)

      setStats({
        totalCopies,
        currentlyBorrowed: dashboardResponse.currentlyBorrowed || 0,
        overdueLoans: overdueResponse.total || 0,
        registeredMembers: members.length,
      })

      setRecentActivity(dashboardResponse.recentActivity || [])
    } catch (err) {
      console.error('Dashboard loading error:', err)
      setError(err.message || 'Failed to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDashboardData()
  }, [fetchDashboardData])

  useEffect(() => {
    const handleRFIDStatus = (status) => {
      setRfidConnected(Boolean(status?.connected))
    }

    const handleSocketConnect = () => {
      socket.emit('get-rfid-status')
    }

    socket.on('rfid-status', handleRFIDStatus)
    socket.on('connect', handleSocketConnect)

    if (socket.connected) {
      socket.emit('get-rfid-status')
    }

    return () => {
      socket.off('rfid-status', handleRFIDStatus)
      socket.off('connect', handleSocketConnect)
    }
  }, [])

  const formatActivityDate = (date) => {
    if (!date) return ''

    return new Date(date).toLocaleString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
            Library Administration
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--color-text)]">
            Overview
          </h1>

          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Monitor your library collection, members, and borrowing activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchDashboardData}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] px-4 py-3 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          <Link
            to="/admin/books"
            className="inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-hover)]"
          >
            <BookOpen size={18} />
            Manage books
          </Link>
        </div>
      </section>

      {error && (
        <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle
              size={20}
              className="mt-0.5 shrink-0 text-[var(--color-danger)]"
            />

            <div>
              <p className="text-sm font-semibold text-[var(--color-text)]">
                Could not load dashboard data
              </p>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                {error}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchDashboardData}
            className="shrink-0 text-sm font-semibold text-[var(--color-primary)] hover:text-[var(--color-primary-hover)]"
          >
            Try again
          </button>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total book copies"
          value={loading ? '—' : stats.totalCopies.toLocaleString()}
          description="Copies in your library collection"
          icon={BookOpen}
          color="blue"
        />

        <StatCard
          title="Currently borrowed"
          value={loading ? '—' : stats.currentlyBorrowed.toLocaleString()}
          description="Active borrowing transactions"
          icon={BookMarked}
          color="blue"
        />

        <StatCard
          title="Overdue loans"
          value={loading ? '—' : stats.overdueLoans.toLocaleString()}
          description="Active loans past their due date"
          icon={Clock3}
          color="amber"
        />

        <StatCard
          title="Registered members"
          value={loading ? '—' : stats.registeredMembers.toLocaleString()}
          description="Approved student and teacher accounts"
          icon={Users}
          color="violet"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4">
            <div>
              <h2 className="font-semibold text-[var(--color-text)]">
                Recent activity
              </h2>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                Latest borrowing and return records
              </p>
            </div>

            <Activity
              size={20}
              className="text-[var(--color-text-muted)]"
            />
          </div>

          <div className="divide-y divide-[var(--color-border)]">
            {loading ? (
              <div className="flex items-center justify-center gap-2 px-5 py-12 text-sm text-[var(--color-text-muted)]">
                <Loader2 size={18} className="animate-spin" />
                Loading recent activity...
              </div>
            ) : recentActivity.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <Activity
                  size={28}
                  className="mx-auto text-[var(--color-text-muted)]"
                />
                <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
                  No recent activity
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Borrowing and return records will appear here.
                </p>
              </div>
            ) : (
              recentActivity.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--color-text)]">
                      {item.member}
                    </p>

                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      {item.action}: {item.book}
                    </p>

                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      {formatActivityDate(item.date)}
                    </p>
                  </div>

                  <span
                    className={[
                      'w-fit shrink-0 rounded-full px-3 py-1 text-xs font-semibold',
                      item.status === 'Returned'
                        ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)]'
                        : 'bg-[var(--color-success)]/10 text-[var(--color-success)]',
                    ].join(' ')}
                  >
                    {item.status}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-[var(--color-border)] px-5 py-3">
            <Link
              to="/admin/transactions"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-primary)] hover:text-[var(--color-primary-hover)]"
            >
              View transactions <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-[var(--color-primary)]/10 p-3 text-[var(--color-primary)]">
                <ClipboardCheck size={22} />
              </div>

              <div>
                <h2 className="font-semibold text-[var(--color-text)]">
                  Account approvals
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Review membership applications
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-6 text-[var(--color-text-muted)]">
              Review student and teacher registrations before granting
              access to the library system.
            </p>

            <Link
              to="/admin/approvals"
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-primary)] hover:text-[var(--color-primary-hover)]"
            >
              Review applications <ArrowRight size={16} />
            </Link>
          </div>

          <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-[var(--color-secondary)]/10 p-3 text-[var(--color-secondary)]">
                <Radio size={22} />
              </div>

              <div>
                <h2 className="font-semibold text-[var(--color-text)]">
                  RFID scanner
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Physical reader connection
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] p-4">
              <div className="flex items-center gap-2">
                <span
                  className={[
                    'h-2 w-2 rounded-full',
                    rfidConnected === null
                      ? 'bg-[var(--color-warning)]'
                      : rfidConnected
                        ? 'bg-[var(--color-success)]'
                        : 'bg-[var(--color-danger)]',
                  ].join(' ')}
                />

                <p className="text-sm font-semibold text-[var(--color-text)]">
                  {rfidConnected === null
                    ? 'Checking connection...'
                    : rfidConnected
                      ? 'Connected'
                      : 'Not connected'}
                </p>
              </div>

              <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                {rfidConnected === null
                  ? 'Waiting for the RFID reader status.'
                  : rfidConnected
                    ? 'The RFID reader is connected and ready.'
                    : 'The RFID reader is currently disconnected.'}
              </p>
            </div>

            <Link
              to="/admin/rfid"
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-primary)] hover:text-[var(--color-primary-hover)]"
            >
              View scanner <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <p className="text-xs text-[var(--color-text-muted)]">
        Dashboard statistics and activity are loaded from your library records.
      </p>
    </div>
  )
}