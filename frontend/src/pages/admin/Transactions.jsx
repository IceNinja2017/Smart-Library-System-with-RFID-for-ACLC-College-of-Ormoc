
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Search,
  RefreshCw,
  Loader2,
  AlertCircle,
  BookOpen,
  BookMarked,
  Clock3,
  CheckCircle2,
  CalendarDays,
  UserRound,
  X,
  ChevronLeft,
  ChevronRight,
  Eye,
  Receipt,
  Radio,
  Wallet,
  ArrowUpDown,
} from 'lucide-react'
import { apiRequest } from '../../lib/apiRequest'

const PAGE_SIZE = 10

const formatDate = (date) => {
  if (!date) return '—'

  return new Date(date).toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

const formatDateOnly = (date) => {
  if (!date) return '—'

  return new Date(date).toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(Number(amount || 0))
}

const getTransactionStatus = (transaction) => {
  if (transaction.returnedAt) return 'RETURNED'

  if (
    transaction.displayStatus === 'OVERDUE' ||
    new Date(transaction.dueDate) < new Date()
  ) {
    return 'OVERDUE'
  }

  return 'BORROWED'
}

const statusStyles = {
  BORROWED:
    'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  RETURNED:
    'bg-green-500/10 text-green-600 dark:text-green-400',
  OVERDUE:
    'bg-red-500/10 text-red-600 dark:text-red-400',
}

const statusLabels = {
  BORROWED: 'Borrowed',
  RETURNED: 'Returned',
  OVERDUE: 'Overdue',
}

function StatusBadge({ status }) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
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
    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-card)]">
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

export default function Transactions() {
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState('ALL')
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedTransaction, setSelectedTransaction] = useState(null)

  const fetchTransactions = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const response = await apiRequest('/borrow/transactions')

      setTransactions(
        Array.isArray(response?.transactions)
          ? response.transactions
          : []
      )
    } catch (err) {
      console.error('Fetch transactions error:', err)
      setError(err.message || 'Failed to load transactions.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTransactions()
  }, [fetchTransactions])

  const summary = useMemo(() => {
    return transactions.reduce(
      (result, transaction) => {
        const status = getTransactionStatus(transaction)

        result.total += 1

        if (status === 'BORROWED') result.borrowed += 1
        if (status === 'RETURNED') result.returned += 1
        if (status === 'OVERDUE') result.overdue += 1

        return result
      },
      {
        total: 0,
        borrowed: 0,
        returned: 0,
        overdue: 0,
      }
    )
  }, [transactions])

  const filteredTransactions = useMemo(() => {
    const searchTerm = search.trim().toLowerCase()

    return transactions.filter((transaction) => {
      const status = getTransactionStatus(transaction)

      const matchesFilter =
        activeFilter === 'ALL' || status === activeFilter

      const borrower = transaction.profile?.fullName || ''
      const usn = transaction.profile?.usn || ''
      const book = transaction.bookCopy?.book?.title || ''
      const author = transaction.bookCopy?.book?.author || ''
      const isbn = transaction.bookCopy?.book?.isbn || ''
      const rfid = transaction.bookCopy?.rfidTag || ''
      const transactionId = transaction.id || ''

      const matchesSearch =
        !searchTerm ||
        [
          borrower,
          usn,
          book,
          author,
          isbn,
          rfid,
          transactionId,
        ].some((value) =>
          String(value).toLowerCase().includes(searchTerm)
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

  const openDetails = (transaction) => {
    setSelectedTransaction(transaction)
  }

  const closeDetails = () => {
    setSelectedTransaction(null)
  }

  const getFineTotal = (transaction) => {
    return (transaction.fines || []).reduce(
      (total, fine) => total + Number(fine.amount || 0),
      0
    )
  }

  const getUnpaidFineTotal = (transaction) => {
    return (transaction.fines || []).reduce(
      (total, fine) =>
        total + (!fine.paid ? Number(fine.amount || 0) : 0),
      0
    )
  }

  return (
    <div className="space-y-7">
      {/* PAGE HEADER */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
            Library Management
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--color-text)]">
            Transactions
          </h1>

          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            View and monitor all book borrowing and return records.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchTransactions}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] px-4 py-3 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            size={17}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </section>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle
              size={20}
              className="mt-0.5 shrink-0 text-[var(--color-danger)]"
            />

            <div>
              <p className="text-sm font-semibold text-[var(--color-text)]">
                Could not load transactions
              </p>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                {error}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchTransactions}
            className="shrink-0 text-sm font-semibold text-[var(--color-primary)]"
          >
            Try again
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total transactions"
          value={loading ? 0 : summary.total}
          description="All borrowing records"
          icon={BookOpen}
          color="blue"
        />

        <SummaryCard
          title="Currently borrowed"
          value={loading ? 0 : summary.borrowed}
          description="Active loans within due date"
          icon={BookMarked}
          color="violet"
        />

        <SummaryCard
          title="Overdue"
          value={loading ? 0 : summary.overdue}
          description="Active loans past their due date"
          icon={Clock3}
          color="red"
        />

        <SummaryCard
          title="Returned"
          value={loading ? 0 : summary.returned}
          description="Completed borrowing records"
          icon={CheckCircle2}
          color="green"
        />
      </section>

      {/* TRANSACTION LIST */}
      <section className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
        {/* SECTION HEADER */}
        <div className="border-b border-[var(--color-border)] p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="font-semibold text-[var(--color-text)]">
                Transaction records
              </h2>

              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                {filteredTransactions.length} record
                {filteredTransactions.length !== 1 ? 's' : ''} found
              </p>
            </div>

            {/* SEARCH */}
            <div className="relative w-full lg:max-w-sm">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => changeSearch(event.target.value)}
                placeholder="Search borrower, book, USN, RFID..."
                className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] py-3 pl-10 pr-4 text-sm text-[var(--color-text)] outline-none transition placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)]"
              />
            </div>
          </div>

          {/* FILTERS */}
          <div className="mt-5 flex flex-wrap gap-2">
            {[
              { value: 'ALL', label: 'All transactions', count: summary.total },
              { value: 'BORROWED', label: 'Borrowed', count: summary.borrowed },
              { value: 'OVERDUE', label: 'Overdue', count: summary.overdue },
              { value: 'RETURNED', label: 'Returned', count: summary.returned },
            ].map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => changeFilter(filter.value)}
                className={[
                  'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition',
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

        {/* TABLE */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 px-5 py-20">
            <Loader2
              size={30}
              className="animate-spin text-[var(--color-primary)]"
            />
            <p className="text-sm text-[var(--color-text-muted)]">
              Loading transaction records...
            </p>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="px-5 py-20 text-center">
            <Receipt
              size={38}
              className="mx-auto text-[var(--color-text-muted)]"
            />

            <h3 className="mt-4 font-semibold text-[var(--color-text)]">
              No transactions found
            </h3>

            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              {search || activeFilter !== 'ALL'
                ? 'Try changing your search or selected filter.'
                : 'Borrowing and return records will appear here.'}
            </p>

            {(search || activeFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setActiveFilter('ALL')
                  setCurrentPage(1)
                }}
                className="mt-4 text-sm font-semibold text-[var(--color-primary)] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left">
                <thead className="bg-[var(--color-background)]">
                  <tr className="border-b border-[var(--color-border)]">
                    <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Borrower
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Book
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Borrowed date
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Due date
                    </th>

                    <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Status
                    </th>

                    <th className="px-5 py-4 text-right text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[var(--color-border)]">
                  {currentTransactions.map((transaction) => {
                    const status = getTransactionStatus(transaction)

                    return (
                      <tr
                        key={transaction.id}
                        className="transition hover:bg-[var(--color-background)]/70"
                      >
                        {/* BORROWER */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                              <UserRound size={18} />
                            </div>

                            <div className="min-w-0">
                              <p className="max-w-[180px] truncate text-sm font-semibold text-[var(--color-text)]">
                                {transaction.profile?.fullName || 'Unknown member'}
                              </p>

                              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                                {transaction.profile?.usn || transaction.profile?.role || '—'}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* BOOK */}
                        <td className="px-5 py-4">
                          <p className="max-w-[230px] truncate text-sm font-semibold text-[var(--color-text)]">
                            {transaction.bookCopy?.book?.title || 'Unknown book'}
                          </p>

                          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                            {transaction.bookCopy?.rfidTag
                              ? `RFID: ${transaction.bookCopy.rfidTag}`
                              : 'No RFID tag'}
                          </p>
                        </td>

                        {/* BORROWED DATE */}
                        <td className="px-5 py-4">
                          <p className="text-sm text-[var(--color-text)]">
                            {formatDateOnly(transaction.borrowedAt)}
                          </p>
                        </td>

                        {/* DUE DATE */}
                        <td className="px-5 py-4">
                          <p
                            className={[
                              'text-sm font-medium',
                              status === 'OVERDUE'
                                ? 'text-[var(--color-danger)]'
                                : 'text-[var(--color-text)]',
                            ].join(' ')}
                          >
                            {formatDateOnly(transaction.dueDate)}
                          </p>
                        </td>

                        {/* STATUS */}
                        <td className="px-5 py-4">
                          <StatusBadge status={status} />
                        </td>

                        {/* ACTION */}
                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => openDetails(transaction)}
                            className="inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-2 text-xs font-semibold text-[var(--color-text)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                          >
                            <Eye size={15} />
                            Details
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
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
                {' '}transactions
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((page) => Math.max(1, page - 1))
                  }
                  disabled={currentPage === 1}
                  className="inline-flex items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-2 text-xs font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)] disabled:cursor-not-allowed disabled:opacity-40"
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
                  className="inline-flex items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-2 text-xs font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-background)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* TRANSACTION DETAILS MODAL */}
      {selectedTransaction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm"
          onClick={closeDetails}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="transaction-details-title"
            className="my-auto w-full max-w-2xl overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {(() => {
              const transaction = selectedTransaction
              const status = getTransactionStatus(transaction)
              const totalFine = getFineTotal(transaction)
              const unpaidFine = getUnpaidFineTotal(transaction)

              return (
                <>
                  <div className="flex items-start justify-between border-b border-[var(--color-border)] p-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                        Transaction details
                      </p>

                      <h2
                        id="transaction-details-title"
                        className="mt-2 text-xl font-bold text-[var(--color-text)]"
                      >
                        Borrowing record
                      </h2>

                      <p className="mt-1 break-all text-xs text-[var(--color-text-muted)]">
                        ID: {transaction.id}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={closeDetails}
                      aria-label="Close transaction details"
                      className="rounded-lg p-2 text-[var(--color-text-muted)] transition hover:bg-[var(--color-background)] hover:text-[var(--color-text)]"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <div className="max-h-[70vh] space-y-6 overflow-y-auto p-5">
                    {/* STATUS */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] bg-[var(--color-background)] p-4">
                      <div>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          Transaction status
                        </p>

                        <div className="mt-2">
                          <StatusBadge status={status} />
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-xs text-[var(--color-text-muted)]">
                          Borrowed on
                        </p>

                        <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                          {formatDate(transaction.borrowedAt)}
                        </p>
                      </div>
                    </div>

                    {/* BORROWER INFORMATION */}
                    <div>
                      <div className="mb-3 flex items-center gap-2">
                        <UserRound
                          size={18}
                          className="text-[var(--color-primary)]"
                        />
                        <h3 className="font-semibold text-[var(--color-text)]">
                          Borrower information
                        </h3>
                      </div>

                      <div className="grid gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] p-4 sm:grid-cols-2">
                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Full name
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                            {transaction.profile?.fullName || '—'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            USN
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                            {transaction.profile?.usn || '—'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Member role
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                            {transaction.profile?.role || '—'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* BOOK INFORMATION */}
                    <div>
                      <div className="mb-3 flex items-center gap-2">
                        <BookOpen
                          size={18}
                          className="text-[var(--color-primary)]"
                        />
                        <h3 className="font-semibold text-[var(--color-text)]">
                          Book information
                        </h3>
                      </div>

                      <div className="grid gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] p-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Book title
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
                            {transaction.bookCopy?.book?.title || '—'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Author
                          </p>
                          <p className="mt-1 text-sm text-[var(--color-text)]">
                            {transaction.bookCopy?.book?.author || '—'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            ISBN
                          </p>
                          <p className="mt-1 text-sm text-[var(--color-text)]">
                            {transaction.bookCopy?.book?.isbn || '—'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            RFID tag
                          </p>
                          <p className="mt-1 flex items-center gap-2 text-sm text-[var(--color-text)]">
                            <Radio size={15} className="text-[var(--color-text-muted)]" />
                            {transaction.bookCopy?.rfidTag || 'No RFID tag'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Copy condition
                          </p>
                          <p className="mt-1 text-sm text-[var(--color-text)]">
                            {transaction.bookCopy?.status || '—'}
                          </p>
                        </div>

                        <div className="sm:col-span-2">
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Book copy ID
                          </p>
                          <p className="mt-1 break-all font-mono text-xs text-[var(--color-text)]">
                            {transaction.bookCopy?.id || '—'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* DATE INFORMATION */}
                    <div>
                      <div className="mb-3 flex items-center gap-2">
                        <CalendarDays
                          size={18}
                          className="text-[var(--color-primary)]"
                        />
                        <h3 className="font-semibold text-[var(--color-text)]">
                          Borrowing and return dates
                        </h3>
                      </div>

                      <div className="grid gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] p-4 sm:grid-cols-2">
                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Borrowed date
                          </p>
                          <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                            {formatDate(transaction.borrowedAt)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Due date
                          </p>
                          <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                            {formatDate(transaction.dueDate)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Returned date
                          </p>
                          <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                            {formatDate(transaction.returnedAt)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Returned condition
                          </p>
                          <p className="mt-1 text-sm font-medium text-[var(--color-text)]">
                            {transaction.returnedCondition || 'Not yet returned'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* FINE INFORMATION */}
                    <div>
                      <div className="mb-3 flex items-center gap-2">
                        <Wallet
                          size={18}
                          className="text-[var(--color-primary)]"
                        />
                        <h3 className="font-semibold text-[var(--color-text)]">
                          Fine information
                        </h3>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-4">
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Total fines
                          </p>
                          <p className="mt-2 text-xl font-bold text-[var(--color-text)]">
                            {formatCurrency(totalFine)}
                          </p>
                        </div>

                        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-4">
                          <p className="text-xs text-[var(--color-text-muted)]">
                            Unpaid fines
                          </p>
                          <p className="mt-2 text-xl font-bold text-[var(--color-danger)]">
                            {formatCurrency(unpaidFine)}
                          </p>
                        </div>
                      </div>

                      {transaction.fines?.length > 0 && (
                        <div className="mt-3 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]">
                          {transaction.fines.map((fine) => (
                            <div
                              key={fine.id}
                              className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] p-3 last:border-b-0"
                            >
                              <div>
                                <p className="text-sm font-medium text-[var(--color-text)]">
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
                        <p className="mt-3 rounded-[var(--radius-md)] bg-[var(--color-background)] p-3 text-center text-xs text-[var(--color-text-muted)]">
                          No fines recorded for this transaction.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end border-t border-[var(--color-border)] p-4">
                    <button
                      type="button"
                      onClick={closeDetails}
                      className="rounded-[var(--radius-md)] bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-hover)]"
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