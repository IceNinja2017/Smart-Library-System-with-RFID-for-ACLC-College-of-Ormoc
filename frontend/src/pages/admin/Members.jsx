
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import {
  Users,
  GraduationCap,
  BriefcaseBusiness,
  Search,
  UserRound,
  RefreshCw,
  Phone,
  CalendarDays,
  IdCard,
  X,
  Loader2,
  BookOpen,
  Clock3,
  CircleDollarSign,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Receipt,
  Banknote,
  CreditCard,
  History,
} from 'lucide-react'
import SummaryCard from '../../components/SummaryCard'

const API_URL = import.meta.env.VITE_API_URL

const MEMBER_PAGE_SIZE = 10
const TRANSACTION_PAGE_SIZE = 5

export default function Members() {
  const [members, setMembers] = useState([])
  const [search, setSearch] = useState('')
  const [selectedRole, setSelectedRole] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Selected member and transaction history
  const [selectedMember, setSelectedMember] = useState(null)
  const [history, setHistory] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')

  // Pagination
  const [memberPage, setMemberPage] = useState(1)
  const [transactionPage, setTransactionPage] = useState(1)

  // Expanded transaction
  const [expandedTransaction, setExpandedTransaction] = useState(null)

  // Clear fines confirmation
  const [showPaymentConfirmation, setShowPaymentConfirmation] = useState(false)
  const [clearingFines, setClearingFines] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [paymentSuccess, setPaymentSuccess] = useState('')

  const getAccessToken = async () => {
    const { data, error } = await supabase.auth.getSession()

    if (error || !data.session?.access_token) {
      throw new Error('Your session has expired. Please sign in again.')
    }

    return data.session.access_token
  }

  // Fetch members
  const fetchMembers = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const token = await getAccessToken()

      const response = await fetch(`${API_URL}/profiles/members`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Failed to load members.')
      }

      setMembers(Array.isArray(result) ? result : [])
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchMembers()
  }, [fetchMembers])

  // Fetch individual member history
  const fetchMemberHistory = async (profileId) => {
    setHistoryLoading(true)
    setHistoryError('')

    try {
      const token = await getAccessToken()

      const response = await fetch(
        `${API_URL}/profiles/${profileId}/transactions`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result.message || 'Failed to load transaction history.',
        )
      }

      setHistory(result)
    } catch (err) {
      setHistoryError(
        err.message || 'Unable to load transaction history.',
      )
    } finally {
      setHistoryLoading(false)
    }
  }

  const openMemberHistory = (member) => {
    setSelectedMember(member)
    setHistory(null)
    setHistoryError('')
    setPaymentError('')
    setPaymentSuccess('')
    setTransactionPage(1)
    setExpandedTransaction(null)
    setShowPaymentConfirmation(false)

    fetchMemberHistory(member.id)
  }

  const closeMemberHistory = () => {
    if (clearingFines) return

    setSelectedMember(null)
    setHistory(null)
    setHistoryError('')
    setPaymentError('')
    setPaymentSuccess('')
    setShowPaymentConfirmation(false)
    setExpandedTransaction(null)
  }

  useEffect(() => {
    if (!selectedMember) return

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (showPaymentConfirmation) {
          setShowPaymentConfirmation(false)
        } else {
          closeMemberHistory()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedMember, showPaymentConfirmation, clearingFines])

  // Record payment for all unpaid fines
  const handleClearFines = async () => {
    if (!selectedMember || clearingFines) return

    setClearingFines(true)
    setPaymentError('')
    setPaymentSuccess('')

    try {
      const token = await getAccessToken()

      const response = await fetch(
        `${API_URL}/profiles/${selectedMember.id}/clear-fines`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        },
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Failed to record payment.')
      }

      setPaymentSuccess(
        `${formatCurrency(result.totalPaid)} cash payment recorded successfully.`,
      )

      setShowPaymentConfirmation(false)

      // Reload member transaction history and balance
      await fetchMemberHistory(selectedMember.id)
    } catch (err) {
      setPaymentError(err.message || 'Failed to record payment.')
      setShowPaymentConfirmation(false)
    } finally {
      setClearingFines(false)
    }
  }

  // Search and filter
  const normalizedSearch = search.trim().toLowerCase()

  const filteredMembers = members.filter((member) => {
    const matchesSearch =
      (member.fullName || '').toLowerCase().includes(normalizedSearch) ||
      (member.usn || '').toLowerCase().includes(normalizedSearch)

    const matchesRole =
      selectedRole === 'ALL' || member.role === selectedRole

    return matchesSearch && matchesRole
  })

  // Reset member page when filters change
  useEffect(() => {
    setMemberPage(1)
  }, [search, selectedRole])

  const totalMemberPages = Math.max(
    1,
    Math.ceil(filteredMembers.length / MEMBER_PAGE_SIZE),
  )

  const currentMembers = filteredMembers.slice(
    (memberPage - 1) * MEMBER_PAGE_SIZE,
    memberPage * MEMBER_PAGE_SIZE,
  )

  const students = members.filter(
    (member) => member.role === 'STUDENT',
  ).length

  const teachers = members.filter(
    (member) => member.role === 'TEACHER',
  ).length

  // Transaction calculations
  const transactions = history?.transactions || []
  const memberFines = history?.fines || []

  const unpaidFines = memberFines.filter((fine) => !fine.paid)

  const totalUnpaidFines = unpaidFines.reduce(
    (total, fine) => total + Number(fine.amount || 0),
    0,
  )

  const activeTransactions = transactions.filter(
    (transaction) => !transaction.returnedAt,
  )

  const returnedTransactions = transactions.filter(
    (transaction) => Boolean(transaction.returnedAt),
  )

  const overdueTransactions = activeTransactions.filter(
    (transaction) => new Date(transaction.dueDate) < new Date(),
  )

  const totalTransactionPages = Math.max(
    1,
    Math.ceil(transactions.length / TRANSACTION_PAGE_SIZE),
  )

  const currentTransactions = transactions.slice(
    (transactionPage - 1) * TRANSACTION_PAGE_SIZE,
    transactionPage * TRANSACTION_PAGE_SIZE,
  )

  const formatDate = (date) => {
    if (!date) return 'Not available'

    const parsedDate = new Date(date)

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Not available'
    }

    return parsedDate.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  const formatDateTime = (date) => {
    if (!date) return 'Not available'

    const parsedDate = new Date(date)

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Not available'
    }

    return parsedDate.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(Number(amount || 0))
  }

  const getTransactionStatus = (transaction) => {
    if (transaction.returnedAt) {
      return {
        label: 'Returned',
        className:
          'bg-[var(--color-success)]/10 text-[var(--color-success)]',
        icon: CheckCircle2,
      }
    }

    if (new Date(transaction.dueDate) < new Date()) {
      return {
        label: 'Overdue',
        className:
          'bg-[var(--color-danger)]/10 text-[var(--color-danger)]',
        icon: AlertCircle,
      }
    }

    return {
      label: 'Borrowed',
      className:
        'bg-[var(--color-primary)]/10 text-[var(--color-primary)]',
      icon: Clock3,
    }
  }

  const goToTransactionPage = (page) => {
    setTransactionPage(
      Math.max(1, Math.min(page, totalTransactionPages)),
    )
    setExpandedTransaction(null)
  }

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
            Membership management
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--color-text)]">
            Members
          </h1>

          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            View and manage approved students and teachers in BookSmart.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchMembers}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)] disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </section>

      {/* Summary cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Total Approved Members"
          value={members.length}
          icon={Users}
        />

        <SummaryCard
          label="Approved Students"
          value={students}
          icon={GraduationCap}
        />

        <SummaryCard
          label="Approved Teachers"
          value={teachers}
          icon={BriefcaseBusiness}
        />
      </section>

      {/* Main error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg bg-[var(--color-danger)]/10 p-4 text-sm text-[var(--color-danger)] sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={fetchMembers}
            className="shrink-0 font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Member directory */}
      <section className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
        <div className="border-b border-[var(--color-border)] p-5">
          <h2 className="font-semibold text-[var(--color-text)]">
            Approved Member Directory
          </h2>

          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Search member names or USNs and filter by account type.
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or USN..."
                className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-2.5 pl-10 pr-3 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <select
              value={selectedRole}
              onChange={(event) => setSelectedRole(event.target.value)}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            >
              <option value="ALL">All member types</option>
              <option value="STUDENT">Students</option>
              <option value="TEACHER">Teachers</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="p-10 text-center text-sm text-[var(--color-text-muted)]">
            Loading approved members...
          </p>
        ) : error && members.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Users
              size={34}
              className="mx-auto text-[var(--color-text-muted)]"
            />
            <p className="mt-3 font-semibold text-[var(--color-text)]">
              Unable to load members
            </p>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Check your connection and try again.
            </p>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Users
              size={34}
              className="mx-auto text-[var(--color-text-muted)]"
            />

            <h3 className="mt-3 font-semibold text-[var(--color-text)]">
              {members.length === 0
                ? 'No approved members yet'
                : 'No members found'}
            </h3>

            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              {members.length === 0
                ? 'Approved student and teacher accounts will appear here.'
                : 'Try another search term or member type.'}
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3">
              <p className="text-sm text-[var(--color-text-muted)]">
                Showing {((memberPage - 1) * MEMBER_PAGE_SIZE) + 1}–
                {Math.min(memberPage * MEMBER_PAGE_SIZE, filteredMembers.length)}
                {' '}of {filteredMembers.length} members
              </p>
            </div>

            <div className="divide-y divide-[var(--color-border)]">
              {currentMembers.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => openMemberHistory(member)}
                  className="group flex w-full flex-col gap-4 p-5 text-left transition hover:bg-[var(--color-background)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                      <UserRound size={21} />
                    </div>

                    <div>
                      <h3 className="font-semibold text-[var(--color-text)]">
                        {member.fullName}
                      </h3>

                      <div className="mt-2 flex flex-col gap-1.5 text-sm text-[var(--color-text-muted)]">
                        <p className="flex items-center gap-2">
                          <IdCard size={15} />
                          USN: {member.usn || 'Not provided'}
                        </p>

                        <p className="flex items-center gap-2">
                          <Phone size={15} />
                          {member.contactNumber || 'No contact number'}
                        </p>

                        <p className="flex items-center gap-2">
                          <CalendarDays size={15} />
                          Registered {formatDate(member.createdAt)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:justify-end">
                    <span className="rounded-full bg-[var(--color-success)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--color-success)]">
                      Approved
                    </span>

                    <span className="rounded-full bg-[var(--color-primary)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)]">
                      {member.role}
                    </span>

                    <ChevronRight
                      size={18}
                      className="ml-1 text-[var(--color-text-muted)] transition group-hover:translate-x-1 group-hover:text-[var(--color-primary)]"
                    />
                  </div>
                </button>
              ))}
            </div>

            {/* Member pagination */}
            {totalMemberPages > 1 && (
              <div className="flex flex-col gap-3 border-t border-[var(--color-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Page {memberPage} of {totalMemberPages}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={memberPage === 1}
                    onClick={() => setMemberPage((page) => page - 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-background)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft size={16} />
                    Previous
                  </button>

                  <button
                    type="button"
                    disabled={memberPage === totalMemberPages}
                    onClick={() => setMemberPage((page) => page + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-background)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        <div className="border-t border-[var(--color-border)] bg-[var(--color-background)] px-5 py-3">
          <p className="text-xs text-[var(--color-text-muted)]">
            Only approved student and teacher accounts are displayed. Click a member to view their transaction history.
          </p>
        </div>
      </section>

      {/* Member transaction sidebar */}
      {selectedMember && (
        <div className="fixed inset-0 z-[100] flex justify-end">
          <button
            type="button"
            aria-label="Close member details"
            onClick={closeMemberHistory}
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Member transaction history"
            className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
          >
            {/* Sidebar header */}
            <div className="flex items-center justify-between border-b border-[var(--color-border)] p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                  Member details
                </p>

                <h2 className="mt-1 text-xl font-bold text-[var(--color-text)]">
                  Transaction History
                </h2>
              </div>

              <button
                type="button"
                onClick={closeMemberHistory}
                disabled={clearingFines}
                className="rounded-lg p-2 text-[var(--color-text-muted)] transition hover:bg-[var(--color-background)] hover:text-[var(--color-text)] disabled:opacity-50"
              >
                <X size={21} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Member identity */}
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                  <UserRound size={23} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="break-words text-lg font-bold text-[var(--color-text)]">
                    {history?.member?.fullName || selectedMember.fullName}
                  </h3>

                  <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                    {history?.member?.usn || selectedMember.usn || 'No USN provided'}
                  </p>

                  <span className="mt-2 inline-flex rounded-full bg-[var(--color-primary)]/10 px-3 py-1 text-xs font-semibold text-[var(--color-primary)]">
                    {history?.member?.role || selectedMember.role}
                  </span>
                </div>
              </div>

              {/* Payment success */}
              {paymentSuccess && (
                <div className="flex items-start gap-2 rounded-lg bg-[var(--color-success)]/10 p-3 text-sm text-[var(--color-success)]">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                  <p>{paymentSuccess}</p>
                </div>
              )}

              {/* Payment error */}
              {paymentError && (
                <div className="flex items-start gap-2 rounded-lg bg-[var(--color-danger)]/10 p-3 text-sm text-[var(--color-danger)]">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <p>{paymentError}</p>
                </div>
              )}

              {/* Outstanding balance */}
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--color-text-muted)]">
                  <CircleDollarSign size={18} />
                  Outstanding Balance
                </div>

                {historyLoading && !history ? (
                  <div className="mt-3 h-8 w-36 animate-pulse rounded bg-[var(--color-border)]" />
                ) : (
                  <p className="mt-2 text-3xl font-bold text-[var(--color-text)]">
                    {formatCurrency(history?.member?.outstandingBalance)}
                  </p>
                )}

                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Total unpaid fines recorded for this member
                </p>

                {/* Clear fines button */}
                <button
                  type="button"
                  onClick={() => {
                    setPaymentError('')
                    setShowPaymentConfirmation(true)
                  }}
                  disabled={
                    historyLoading ||
                    !history ||
                    unpaidFines.length === 0 ||
                    clearingFines
                  }
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Banknote size={17} />
                  Record Cash Payment
                </button>

                {history && unpaidFines.length === 0 && (
                  <p className="mt-2 text-center text-xs text-[var(--color-text-muted)]">
                    No unpaid fines to clear.
                  </p>
                )}
              </div>

              {/* Summary */}
              <div>
                <h3 className="mb-3 font-semibold text-[var(--color-text)]">
                  Borrowing Summary
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--color-border)] p-3">
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Total Transactions
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[var(--color-text)]">
                      {historyLoading && !history ? '—' : transactions.length}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[var(--color-border)] p-3">
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Currently Borrowed
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[var(--color-primary)]">
                      {historyLoading && !history ? '—' : activeTransactions.length}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[var(--color-border)] p-3">
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Returned
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[var(--color-success)]">
                      {historyLoading && !history ? '—' : returnedTransactions.length}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[var(--color-border)] p-3">
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Overdue
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[var(--color-danger)]">
                      {historyLoading && !history ? '—' : overdueTransactions.length}
                    </p>
                  </div>
                </div>
              </div>

              {/* Transaction history */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-[var(--color-text)]">
                      Borrowing Records
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                      {transactions.length} total records
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setTransactionPage(1)
                      fetchMemberHistory(selectedMember.id)
                    }}
                    disabled={historyLoading}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-primary)] hover:underline disabled:opacity-50"
                  >
                    <RefreshCw
                      size={13}
                      className={historyLoading ? 'animate-spin' : ''}
                    />
                    Refresh
                  </button>
                </div>

                {historyLoading && !history && (
                  <div className="flex flex-col items-center gap-3 py-10 text-[var(--color-text-muted)]">
                    <Loader2 size={28} className="animate-spin text-[var(--color-primary)]" />
                    <p className="text-sm">Loading transaction history...</p>
                  </div>
                )}

                {historyError && (
                  <div className="rounded-lg bg-[var(--color-danger)]/10 p-4 text-sm text-[var(--color-danger)]">
                    <p>{historyError}</p>

                    <button
                      type="button"
                      onClick={() => fetchMemberHistory(selectedMember.id)}
                      className="mt-3 font-semibold underline"
                    >
                      Try again
                    </button>
                  </div>
                )}

                {!historyLoading && history && transactions.length === 0 && (
                  <div className="rounded-xl border border-dashed border-[var(--color-border)] px-4 py-10 text-center">
                    <BookOpen
                      size={32}
                      className="mx-auto text-[var(--color-text-muted)]"
                    />

                    <p className="mt-3 font-semibold text-[var(--color-text)]">
                      No borrowing records
                    </p>

                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      This member has no transaction history yet.
                    </p>
                  </div>
                )}

                {/* Compact transaction cards */}
                {!historyLoading && history && transactions.length > 0 && (
                  <div className="space-y-3">
                    {currentTransactions.map((transaction) => {
                      const book = transaction.bookCopy?.book
                      const status = getTransactionStatus(transaction)
                      const StatusIcon = status.icon
                      const isExpanded =
                        expandedTransaction === transaction.id

                      const transactionFines = transaction.fines || []
                      const unpaidTransactionFines =
                        transactionFines.filter((fine) => !fine.paid)

                      return (
                        <article
                          key={transaction.id}
                          className="overflow-hidden rounded-xl border border-[var(--color-border)]"
                        >
                          {/* Always-visible compact information */}
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTransaction(
                                isExpanded ? null : transaction.id,
                              )
                            }
                            className="flex w-full items-start gap-3 p-3 text-left transition hover:bg-[var(--color-background)]"
                          >
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                              <BookOpen size={19} />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="break-words text-sm font-semibold text-[var(--color-text)]">
                                  {book?.title || 'Unknown book'}
                                </h4>

                                <span
                                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ${status.className}`}
                                >
                                  <StatusIcon size={11} />
                                  {status.label}
                                </span>
                              </div>

                              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                                {book?.author || 'Unknown author'}
                              </p>

                              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--color-text-muted)]">
                                <span>
                                  Borrowed: {formatDate(transaction.borrowedAt)}
                                </span>
                                <span>
                                  Due: {formatDate(transaction.dueDate)}
                                </span>
                              </div>
                            </div>

                            <ChevronDown
                              size={17}
                              className={`mt-1 shrink-0 text-[var(--color-text-muted)] transition-transform ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          {/* Expandable details */}
                          {isExpanded && (
                            <div className="space-y-3 border-t border-[var(--color-border)] bg-[var(--color-background)] p-3">
                              <div className="grid grid-cols-2 gap-3 text-xs">
                                <div>
                                  <p className="text-[var(--color-text-muted)]">
                                    Borrowed
                                  </p>
                                  <p className="mt-1 font-medium text-[var(--color-text)]">
                                    {formatDateTime(transaction.borrowedAt)}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-[var(--color-text-muted)]">
                                    Due Date
                                  </p>
                                  <p className="mt-1 font-medium text-[var(--color-text)]">
                                    {formatDate(transaction.dueDate)}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-[var(--color-text-muted)]">
                                    Returned
                                  </p>
                                  <p className="mt-1 font-medium text-[var(--color-text)]">
                                    {transaction.returnedAt
                                      ? formatDateTime(transaction.returnedAt)
                                      : 'Not yet returned'}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-[var(--color-text-muted)]">
                                    Return Condition
                                  </p>
                                  <p className="mt-1 font-medium text-[var(--color-text)]">
                                    {transaction.returnedCondition || 'Not recorded'}
                                  </p>
                                </div>

                                <div className="col-span-2">
                                  <p className="text-[var(--color-text-muted)]">
                                    Book Copy ID
                                  </p>
                                  <p className="mt-1 break-all font-mono text-[var(--color-text)]">
                                    {transaction.bookCopyId}
                                  </p>
                                </div>

                                {book?.isbn && (
                                  <div className="col-span-2">
                                    <p className="text-[var(--color-text-muted)]">
                                      ISBN
                                    </p>
                                    <p className="mt-1 font-medium text-[var(--color-text)]">
                                      {book.isbn}
                                    </p>
                                  </div>
                                )}
                              </div>

                              {/* Fine details */}
                              <div className="border-t border-[var(--color-border)] pt-3">
                                <div className="mb-2 flex items-center gap-2">
                                  <Receipt
                                    size={15}
                                    className="text-[var(--color-text-muted)]"
                                  />
                                  <p className="text-xs font-semibold text-[var(--color-text)]">
                                    Fine Records ({transactionFines.length})
                                  </p>
                                </div>

                                {transactionFines.length === 0 ? (
                                  <p className="text-xs text-[var(--color-text-muted)]">
                                    No fines recorded for this transaction.
                                  </p>
                                ) : (
                                  <div className="space-y-2">
                                    {transactionFines.map((fine) => (
                                      <div
                                        key={fine.id}
                                        className="flex items-center justify-between gap-3 text-xs"
                                      >
                                        <div>
                                          <p className="font-medium text-[var(--color-text)]">
                                            {formatCurrency(fine.amount)}
                                          </p>
                                          <p className="text-[var(--color-text-muted)]">
                                            {formatDate(fine.createdAt)}
                                          </p>
                                        </div>

                                        <span
                                          className={`rounded-full px-2 py-1 font-semibold ${
                                            fine.paid
                                              ? 'bg-[var(--color-success)]/10 text-[var(--color-success)]'
                                              : 'bg-[var(--color-danger)]/10 text-[var(--color-danger)]'
                                          }`}
                                        >
                                          {fine.paid ? 'Paid' : 'Unpaid'}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {unpaidTransactionFines.length > 0 && (
                                  <p className="mt-2 text-xs font-medium text-[var(--color-danger)]">
                                    Unpaid: {formatCurrency(
                                      unpaidTransactionFines.reduce(
                                        (sum, fine) => sum + Number(fine.amount || 0),
                                        0,
                                      ),
                                    )}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </article>
                      )
                    })}
                  </div>
                )}

                {/* Transaction pagination */}
                {!historyLoading && history && transactions.length > TRANSACTION_PAGE_SIZE && (
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-3">
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Page {transactionPage} of {totalTransactionPages}
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={transactionPage === 1}
                        onClick={() => goToTransactionPage(transactionPage - 1)}
                        className="rounded-lg border border-[var(--color-border)] p-2 text-[var(--color-text)] hover:bg-[var(--color-background)] disabled:opacity-40"
                        aria-label="Previous transaction page"
                      >
                        <ChevronLeft size={16} />
                      </button>

                      <button
                        type="button"
                        disabled={transactionPage === totalTransactionPages}
                        onClick={() => goToTransactionPage(transactionPage + 1)}
                        className="rounded-lg border border-[var(--color-border)] p-2 text-[var(--color-text)] hover:bg-[var(--color-background)] disabled:opacity-40"
                        aria-label="Next transaction page"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Fine summary */}
              {history && (
                <div className="rounded-xl border border-[var(--color-border)] p-4">
                  <div className="flex items-center gap-2">
                    <History
                      size={17}
                      className="text-[var(--color-primary)]"
                    />
                    <h3 className="font-semibold text-[var(--color-text)]">
                      Fine Summary
                    </h3>
                  </div>

                  <div className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-[var(--color-text-muted)]">
                        Total fine records
                      </span>
                      <span className="font-medium text-[var(--color-text)]">
                        {memberFines.length}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-[var(--color-text-muted)]">
                        Paid records
                      </span>
                      <span className="font-medium text-[var(--color-success)]">
                        {memberFines.filter((fine) => fine.paid).length}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-[var(--color-text-muted)]">
                        Unpaid records
                      </span>
                      <span className="font-medium text-[var(--color-danger)]">
                        {unpaidFines.length}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3 border-t border-[var(--color-border)] pt-2">
                      <span className="font-semibold text-[var(--color-text)]">
                        Unpaid fine total
                      </span>
                      <span className="font-bold text-[var(--color-danger)]">
                        {formatCurrency(totalUnpaidFines)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar footer */}
            <div className="border-t border-[var(--color-border)] bg-[var(--color-background)] p-4">
              <button
                type="button"
                onClick={closeMemberHistory}
                disabled={clearingFines}
                className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)] disabled:opacity-50"
              >
                Close
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Cash payment confirmation modal */}
      {showPaymentConfirmation && selectedMember && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-confirmation-title"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[var(--color-border)] p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                  <Banknote size={23} />
                </div>

                <div>
                  <h3
                    id="payment-confirmation-title"
                    className="font-bold text-[var(--color-text)]"
                  >
                    Confirm Cash Payment
                  </h3>

                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    Record payment for accumulated fines
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPaymentConfirmation(false)}
                disabled={clearingFines}
                className="rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-background)] disabled:opacity-50"
                aria-label="Close confirmation"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                Are you sure you have received the cash payment from this member?
                This will mark all of their currently unpaid fines as paid in one transaction.
              </p>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Member
                </p>

                <p className="mt-1 font-semibold text-[var(--color-text)]">
                  {selectedMember.fullName}
                </p>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Unpaid fine records
                    </p>
                    <p className="mt-1 font-semibold text-[var(--color-text)]">
                      {unpaidFines.length}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Total cash received
                    </p>
                    <p className="mt-1 text-xl font-bold text-[var(--color-text)]">
                      {formatCurrency(totalUnpaidFines)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-[var(--color-primary)]/10 p-3 text-xs text-[var(--color-text)]">
                <AlertCircle
                  size={16}
                  className="mt-0.5 shrink-0 text-[var(--color-primary)]"
                />
                <p>
                  All unpaid fines will receive the same payment date.
                  Existing fine records will be preserved as paid history.
                  This action should only be confirmed after receiving the cash.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--color-border)] p-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowPaymentConfirmation(false)}
                disabled={clearingFines}
                className="rounded-lg border border-[var(--color-border)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleClearFines}
                disabled={clearingFines || unpaidFines.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {clearingFines ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Recording Payment...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    Confirm Cash Payment
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}