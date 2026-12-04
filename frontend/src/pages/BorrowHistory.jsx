
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  BookMarked,
  Clock3,
  CheckCircle2,
  Search,
  RefreshCw,
  Loader2,
  AlertCircle,
  CalendarDays,
  UserRound,
  X,
  ChevronLeft,
  ChevronRight,
  Eye,
  Receipt,
  Wallet,
  Radio,
  History,
  Library,
} from 'lucide-react'
import { apiRequest } from '../lib/apiRequest'

const PAGE_SIZE = 6

const formatDate = (date) => {
  if (!date) return '—'

  return new Date(date).toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const formatDateTime = (date) => {
  if (!date) return '—'

  return new Date(date).toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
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

const getStatus = (transaction) => {
  if (transaction.returnedAt) return 'RETURNED'

  if (new Date(transaction.dueDate) < new Date()) {
    return 'OVERDUE'
  }

  return 'BORROWED'
}

const statusStyles = {
  BORROWED: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  RETURNED: 'bg-green-500/10 text-green-600 dark:text-green-400',
  OVERDUE: 'bg-red-500/10 text-red-600 dark:text-red-400',
}

const statusLabels = {
  BORROWED: 'Currently borrowed',
  RETURNED: 'Returned',
  OVERDUE: 'Overdue',
}

function StatusBadge({ status }) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold',
        statusStyles[status] || statusStyles.BORROWED,
      ].join(' ')}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {statusLabels[status] || status}
    </span>
  )
}

function SummaryCard({ title, value, description, icon: Icon, color }) {
  const colors = {
    blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    green: 'bg-green-500/10 text-green-600 dark:text-green-400',
    red: 'bg-red-500/10 text-red-600 dark:text-red-400',
    violet: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  }

  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-card)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[var(--color-text-muted)]">
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold tracking-tight text-[var(--color-text)]">
            {value.toLocaleString()}
          </p>

          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            {description}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${colors[color]}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  )
}

function EmptyState({ filtered, onClear }) {
  return (
    <div className="px-5 py-16 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
        <Library size={30} />
      </div>

      <h3 className="mt-5 text-lg font-semibold text-[var(--color-text)]">
        {filtered ? 'No matching records' : 'Your reading journey starts here'}
      </h3>

      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--color-text-muted)]">
        {filtered
          ? 'We could not find any borrowing records matching your search or filter.'
          : 'Your borrowing and return history will appear here once you borrow a book from the library.'}
      </p>

      {filtered && (
        <button
          type="button"
          onClick={onClear}
          className="mt-5 text-sm font-semibold text-[var(--color-primary)] hover:underline"
        >
          Clear search and filters
        </button>
      )}
    </div>
  )
}

export default function BorrowHistory() {
  const [member, setMember] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [fines, setFines] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState('ALL')
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedTransaction, setSelectedTransaction] = useState(null)

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const response = await apiRequest('/profiles/me/transactions')

      setMember(response?.member || null)
      setTransactions(
        Array.isArray(response?.transactions)
          ? response.transactions
          : []
      )
      setFines(Array.isArray(response?.fines) ? response.fines : [])
    } catch (err) {
      console.error('Borrowing history error:', err)
      setError(err.message || 'Could not load your borrowing history.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  const summary = useMemo(() => {
    return transactions.reduce(
      (result, transaction) => {
        const status = getStatus(transaction)

        result.total += 1

        if (status === 'BORROWED') result.borrowed += 1
        if (status === 'OVERDUE') result.overdue += 1
        if (status === 'RETURNED') result.returned += 1

        return result
      },
      {
        total: 0,
        borrowed: 0,
        overdue: 0,
        returned: 0,
      }
    )
  }, [transactions])

  const unpaidBalance = useMemo(() => {
    return fines.reduce(
      (total, fine) =>
        total + (!fine.paid ? Number(fine.amount || 0) : 0),
      0
    )
  }, [fines])

  const filteredTransactions = useMemo(() => {
    const term = search.trim().toLowerCase()

    return transactions.filter((transaction) => {
      const status = getStatus(transaction)

      const matchesFilter =
        activeFilter === 'ALL' || status === activeFilter

      const title = transaction.bookCopy?.book?.title || ''
      const author = transaction.bookCopy?.book?.author || ''
      const isbn = transaction.bookCopy?.book?.isbn || ''
      const rfid = transaction.bookCopy?.rfidTag || ''

      const matchesSearch =
        !term ||
        [title, author, isbn, rfid, transaction.id].some((value) =>
          String(value || '').toLowerCase().includes(term)
        )

      return matchesFilter && matchesSearch
    })
  }, [transactions, search, activeFilter])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / PAGE_SIZE)
  )

  const currentTransactions = filteredTransactions.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  const changeFilter = (filter) => {
    setActiveFilter(filter)
    setCurrentPage(1)
  }

  const changeSearch = (value) => {
    setSearch(value)
    setCurrentPage(1)
  }

  const clearFilters = () => {
    setSearch('')
    setActiveFilter('ALL')
    setCurrentPage(1)
  }

  const getTransactionFines = (transaction) => {
    return (transaction.fines || []).reduce(
      (total, fine) => total + Number(fine.amount || 0),
      0
    )
  }

  const getTransactionUnpaidFines = (transaction) => {
    return (transaction.fines || []).reduce(
      (total, fine) =>
        total + (!fine.paid ? Number(fine.amount || 0) : 0),
      0
    )
  }

  return (
    <div className="space-y-7">
      {/* HEADER */}
      <section className="relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-[var(--color-primary)]/5 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)]">
              <History size={14} />
              Personal library records
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[var(--color-text)]">
              My Borrowing History
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--color-text-muted)]">
              Keep track of the books you've borrowed, your upcoming due
              dates, and your completed returns.
            </p>

            {member && (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <span className="inline-flex items-center gap-2 font-semibold text-[var(--color-text)]">
                  <UserRound size={16} className="text-[var(--color-primary)]" />
                  {member.fullName}
                </span>

                {member.usn && (
                  <span className="text-[var(--color-text-muted)]">
                    USN: {member.usn}
                  </span>
                )}

                {member.role && (
                  <span className="rounded-full bg-[var(--color-background)] px-3 py-1 text-xs font-semibold text-[var(--color-text-muted)]">
                    {member.role}
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={fetchHistory}
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh history
          </button>
        </div>
      </section>

      {/* ERROR */}
      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle
              size={20}
              className="mt-0.5 shrink-0 text-[var(--color-danger)]"
            />

            <div>
              <p className="text-sm font-semibold text-[var(--color-text)]">
                Unable to load borrowing history
              </p>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                {error}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchHistory}
            className="shrink-0 text-sm font-semibold text-[var(--color-primary)]"
          >
            Try again
          </button>
        </div>
      )}

      {/* SUMMARY */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total borrowed"
          value={loading ? 0 : summary.total}
          description="All your borrowing records"
          icon={BookOpen}
          color="blue"
        />

        <SummaryCard
        title="Currently borrowed"
        value={
            loading
            ? '0'
            : member?.role === 'STUDENT'
                ? `${summary.borrowed} / 3`
                : summary.borrowed
        }
        description={
            member?.role === 'STUDENT'
            ? 'Your current loans out of 3 allowed books'
            : 'Your active borrowed books'
        }
        icon={BookMarked}
        color="violet"
        />

        <SummaryCard
          title="Overdue books"
          value={loading ? 0 : summary.overdue}
          description="Books past their due dates"
          icon={Clock3}
          color="red"
        />

        <SummaryCard
          title="Returned books"
          value={loading ? 0 : summary.returned}
          description="Successfully completed returns"
          icon={CheckCircle2}
          color="green"
        />
      </section>

      {/* OUTSTANDING BALANCE */}
      {!loading && member && (
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-500/10 p-3 text-amber-600 dark:text-amber-400">
              <Wallet size={22} />
            </div>

            <div>
              <h2 className="font-semibold text-[var(--color-text)]">
                Outstanding fines
              </h2>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                Your current unpaid fine balance
              </p>
            </div>
          </div>

          <p className="text-2xl font-bold text-[var(--color-text)]">
            {formatCurrency(member.outstandingBalance ?? unpaidBalance)}
          </p>
        </section>
      )}

      {/* HISTORY */}
      <section className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
        <div className="border-b border-[var(--color-border)] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-lg font-bold text-[var(--color-text)]">
                Your book records
              </h2>

              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                A complete history of your library activity.
              </p>
            </div>

            <div className="relative w-full lg:max-w-sm">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => changeSearch(event.target.value)}
                placeholder="Search by book title, author, ISBN..."
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] py-3 pl-10 pr-4 text-sm text-[var(--color-text)] outline-none transition placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)]"
              />
            </div>
          </div>

          {/* FILTER TABS */}
          <div className="mt-5 flex flex-wrap gap-2">
            {[
              { value: 'ALL', label: 'All records', count: summary.total },
              { value: 'BORROWED', label: 'Borrowed', count: summary.borrowed },
              { value: 'OVERDUE', label: 'Overdue', count: summary.overdue },
              { value: 'RETURNED', label: 'Returned', count: summary.returned },
            ].map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => changeFilter(filter.value)}
                className={[
                  'inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold transition',
                  activeFilter === filter.value
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                    : 'border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-text)]',
                ].join(' ')}
              >
                {filter.label}

                <span
                  className={[
                    'rounded-full px-2 py-0.5 text-[10px]',
                    activeFilter === filter.value
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--color-surface)] text-[var(--color-text-muted)]',
                  ].join(' ')}
                >
                  {filter.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* LOADING */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 px-5 py-20">
            <Loader2
              size={30}
              className="animate-spin text-[var(--color-primary)]"
            />
            <p className="text-sm text-[var(--color-text-muted)]">
              Loading your borrowing history...
            </p>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <EmptyState
            filtered={Boolean(search || activeFilter !== 'ALL')}
            onClear={clearFilters}
          />
        ) : (
          <>
            {/* BOOK RECORD CARDS */}
            <div className="divide-y divide-[var(--color-border)]">
              {currentTransactions.map((transaction) => {
                const status = getStatus(transaction)
                const book = transaction.bookCopy?.book
                const transactionFine = getTransactionFines(transaction)
                const unpaidFine = getTransactionUnpaidFines(transaction)

                return (
                  <article
                    key={transaction.id}
                    className="p-5 transition hover:bg-[var(--color-background)]/50 sm:p-6"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row">
                      {/* BOOK ICON */}
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                        <BookOpen size={30} strokeWidth={1.7} />
                      </div>

                      {/* BOOK INFORMATION */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div className="min-w-0">
                            <h3 className="break-words text-base font-bold text-[var(--color-text)]">
                              {book?.title || 'Unknown book'}
                            </h3>

                            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                              {book?.author || 'Author unavailable'}
                            </p>

                            <div className="mt-3">
                              <StatusBadge status={status} />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedTransaction(transaction)}
                            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] px-4 py-2.5 text-xs font-semibold text-[var(--color-text)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                          >
                            <Eye size={15} />
                            View details
                          </button>
                        </div>

                        {/* DATES */}
                        <div className="mt-5 grid gap-4 sm:grid-cols-3">
                          <div className="flex items-start gap-2.5">
                            <CalendarDays
                              size={16}
                              className="mt-0.5 shrink-0 text-[var(--color-text-muted)]"
                            />
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                                Borrowed
                              </p>
                              <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                                {formatDate(transaction.borrowedAt)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-start gap-2.5">
                            <Clock3
                              size={16}
                              className={[
                                'mt-0.5 shrink-0',
                                status === 'OVERDUE'
                                  ? 'text-[var(--color-danger)]'
                                  : 'text-[var(--color-text-muted)]',
                              ].join(' ')}
                            />
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                                Due date
                              </p>
                              <p
                                className={[
                                  'mt-1 text-sm font-semibold',
                                  status === 'OVERDUE'
                                    ? 'text-[var(--color-danger)]'
                                    : 'text-[var(--color-text)]',
                                ].join(' ')}
                              >
                                {formatDate(transaction.dueDate)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-start gap-2.5">
                            <CheckCircle2
                              size={16}
                              className="mt-0.5 shrink-0 text-[var(--color-text-muted)]"
                            />
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                                Returned
                              </p>
                              <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                                {formatDate(transaction.returnedAt)}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* FINE SUMMARY */}
                        {transactionFine > 0 && (
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--color-background)] px-4 py-3">
                            <span className="text-xs text-[var(--color-text-muted)]">
                              Fine recorded: {formatCurrency(transactionFine)}
                            </span>

                            <span
                              className={[
                                'text-xs font-semibold',
                                unpaidFine > 0
                                  ? 'text-[var(--color-danger)]'
                                  : 'text-green-600 dark:text-green-400',
                              ].join(' ')}
                            >
                              {unpaidFine > 0
                                ? `${formatCurrency(unpaidFine)} unpaid`
                                : 'Fully paid'}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            {/* PAGINATION */}
            <div className="flex flex-col gap-3 border-t border-[var(--color-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[var(--color-text-muted)]">
                Showing{' '}
                <span className="font-semibold text-[var(--color-text)]">
                  {(currentPage - 1) * PAGE_SIZE + 1}
                </span>
                {' '}to{' '}
                <span className="font-semibold text-[var(--color-text)]">
                  {Math.min(
                    currentPage * PAGE_SIZE,
                    filteredTransactions.length
                  )}
                </span>
                {' '}of{' '}
                <span className="font-semibold text-[var(--color-text)]">
                  {filteredTransactions.length}
                </span>
                {' '}records
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((page) => Math.max(1, page - 1))
                  }
                  disabled={currentPage === 1}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--color-border)] px-3 py-2 text-xs font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={15} />
                  Previous
                </button>

                <span className="px-2 text-xs font-medium text-[var(--color-text-muted)]">
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((page) =>
                      Math.min(totalPages, page + 1)
                    )
                  }
                  disabled={currentPage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--color-border)] px-3 py-2 text-xs font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* TRANSACTION DETAILS */}
      {selectedTransaction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setSelectedTransaction(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="borrow-details-title"
            className="my-auto w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {(() => {
              const transaction = selectedTransaction
              const book = transaction.bookCopy?.book
              const status = getStatus(transaction)
              const totalFine = getTransactionFines(transaction)
              const unpaidFine = getTransactionUnpaidFines(transaction)

              return (
                <>
                  <div className="flex items-start justify-between border-b border-[var(--color-border)] p-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                        Personal borrowing record
                      </p>

                      <h2
                        id="borrow-details-title"
                        className="mt-2 text-xl font-bold text-[var(--color-text)]"
                      >
                        Book details
                      </h2>

                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        Transaction information
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedTransaction(null)}
                      aria-label="Close details"
                      className="rounded-lg p-2 text-[var(--color-text-muted)] transition hover:bg-[var(--color-background)] hover:text-[var(--color-text)]"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5">
                    <div className="flex items-start gap-4 rounded-xl bg-[var(--color-background)] p-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                        <BookOpen size={27} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-[var(--color-text)]">
                          {book?.title || 'Unknown book'}
                        </h3>

                        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                          {book?.author || 'Author unavailable'}
                        </p>

                        <div className="mt-3">
                          <StatusBadge status={status} />
                        </div>
                      </div>
                    </div>

                    {/* DATES */}
                    <div>
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                        <CalendarDays size={17} className="text-[var(--color-primary)]" />
                        Borrowing timeline
                      </h3>

                      <div className="space-y-4 rounded-xl border border-[var(--color-border)] p-4">
                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Borrowed date
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                            {formatDateTime(transaction.borrowedAt)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Due date
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                            {formatDateTime(transaction.dueDate)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Returned date
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                            {formatDateTime(transaction.returnedAt)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Returned condition
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                            {transaction.returnedCondition || 'Not yet returned'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* COPY INFORMATION */}
                    <div>
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                        <Radio size={17} className="text-[var(--color-primary)]" />
                        Copy information
                      </h3>

                      <div className="grid gap-4 rounded-xl border border-[var(--color-border)] p-4 sm:grid-cols-2">
                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            RFID tag
                          </p>
                          <p className="mt-1 break-all text-sm font-medium text-[var(--color-text)]">
                            {transaction.bookCopy?.rfidTag || 'No RFID tag'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            ISBN
                          </p>
                          <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                            {book?.isbn || '—'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Copy condition
                          </p>
                          <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                            {transaction.bookCopy?.status || '—'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* FINES */}
                    <div>
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                        <Wallet size={17} className="text-[var(--color-primary)]" />
                        Fine summary
                      </h3>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-[var(--color-border)] p-4">
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Total fines
                          </p>
                          <p className="mt-2 text-lg font-bold text-[var(--color-text)]">
                            {formatCurrency(totalFine)}
                          </p>
                        </div>

                        <div className="rounded-xl border border-[var(--color-border)] p-4">
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Unpaid fines
                          </p>
                          <p className="mt-2 text-lg font-bold text-[var(--color-danger)]">
                            {formatCurrency(unpaidFine)}
                          </p>
                        </div>
                      </div>

                      {transaction.fines?.length > 0 && (
                        <div className="mt-3 divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)]">
                          {transaction.fines.map((fine) => (
                            <div
                              key={fine.id}
                              className="flex items-center justify-between gap-3 p-3"
                            >
                              <div>
                                <p className="text-sm font-semibold text-[var(--color-text)]">
                                  {formatCurrency(fine.amount)}
                                </p>
                                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                                  {formatDate(fine.createdAt)}
                                </p>
                              </div>

                              <span
                                className={[
                                  'rounded-full px-3 py-1 text-xs font-semibold',
                                  fine.paid
                                    ? 'bg-green-500/10 text-green-600 dark:text-green-400'
                                    : 'bg-red-500/10 text-red-600 dark:text-red-400',
                                ].join(' ')}
                              >
                                {fine.paid ? 'Paid' : 'Unpaid'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {(!transaction.fines || transaction.fines.length === 0) && (
                        <p className="mt-3 rounded-xl bg-[var(--color-background)] p-3 text-center text-xs text-[var(--color-text-muted)]">
                          No fines recorded for this book.
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl bg-[var(--color-background)] p-4">
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Transaction reference
                      </p>
                      <p className="mt-1 break-all font-mono text-xs text-[var(--color-text)]">
                        {transaction.id}
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end border-t border-[var(--color-border)] p-4">
                    <button
                      type="button"
                      onClick={() => setSelectedTransaction(null)}
                      className="rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-hover)]"
                    >
                      Close
                    </button>
                  </div>
                </>
              )
            })()}
          </div>
        </div>
      )}
    </div>
  )
}