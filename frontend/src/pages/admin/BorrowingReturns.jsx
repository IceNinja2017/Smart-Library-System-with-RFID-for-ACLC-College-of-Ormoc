
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Search,
  ScanLine,
  UserRound,
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ArrowRightLeft,
  Loader2,
  X,
  Wifi,
  WifiOff,
  GraduationCap,
  Users,
  Clock3,
  Hand,
  ChevronRight,
  ArrowLeft,
} from 'lucide-react'

import { socket } from '../../lib/socket'
import { apiRequest } from '../../lib/apiRequest'

const COLORS = {
  blue: '#1746A2',
  blueHover: '#123780',
  red: '#D62828',
  redHover: '#B71C1C',
}

const getToday = () => {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  return date
}

const toDateInput = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const formatDate = (value) => {
  if (!value) return '—'

  return new Date(value).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function getList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.profiles)) return data.profiles
  if (Array.isArray(data?.data)) return data.data
  if (Array.isArray(data?.data?.profiles)) return data.data.profiles

  return []
}

function getProfileType(profile) {
  if (profile?.role === 'STUDENT') return 'STUDENT'
  if (profile?.role === 'TEACHER') return 'TEACHER'

  return ''
}

function getProfileName(profile) {
  return profile?.fullName || 'Unnamed user'
}

function getBookTitle(copy) {
  return copy?.book?.title || 'Unknown book'
}

function getBookAuthor(copy) {
  return copy?.book?.author || 'Unknown author'
}

function getTransactions(profile) {
  return profile?.borrowTransactions || profile?.transactions || []
}

function getTransaction(data) {
  return (
    data?.transaction ||
    data?.activeBorrow ||
    data?.borrowTransaction ||
    data?.data?.transaction ||
    data?.data ||
    null
  )
}

function getTransactionProfile(transaction) {
  return transaction?.profile || transaction?.borrower || null
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{label}</p>
          <p className="text-2xl font-bold text-gray-800 mt-1">{value}</p>
        </div>

        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center"
          style={{
            backgroundColor: `${color}15`,
            color,
          }}
        >
          <Icon size={21} />
        </div>
      </div>
    </div>
  )
}

function StatusMessage({ type = 'info', children }) {
  const styles = {
    info: 'bg-blue-50 border-blue-200 text-blue-800',
    success: 'bg-green-50 border-green-200 text-green-800',
    warning: 'bg-amber-50 border-amber-200 text-amber-800',
    error: 'bg-red-50 border-red-200 text-red-800',
  }

  return (
    <div className={`flex items-start gap-2 p-3 rounded-lg border text-sm ${styles[type]}`}>
      <AlertCircle size={18} className="shrink-0 mt-0.5" />
      <div>{children}</div>
    </div>
  )
}

export default function BorrowingReturns() {
  const [activeTab, setActiveTab] = useState('borrow')

  // RFID
  const [scanning, setScanning] = useState(false)
  const [rfidConnected, setRfidConnected] = useState(null)

  // Manual copy search
  const [manualSearchOpen, setManualSearchOpen] = useState(false)
  const [manualSearch, setManualSearch] = useState('')
  const [manualBooks, setManualBooks] = useState([])
  const [manualLoading, setManualLoading] = useState(false)
  const [manualSearchError, setManualSearchError] = useState('')
  const [selectedManualBook, setSelectedManualBook] = useState(null)
  const [manualCopies, setManualCopies] = useState([])
  const [manualCopiesLoading, setManualCopiesLoading] = useState(false)

  // Identification method
  const [borrowIdentification, setBorrowIdentification] = useState('')
  const [returnIdentification, setReturnIdentification] = useState('')

  // Borrowing
  const [borrowCopy, setBorrowCopy] = useState(null)
  const [borrowerSearch, setBorrowerSearch] = useState('')
  const [borrowers, setBorrowers] = useState([])
  const [selectedBorrower, setSelectedBorrower] = useState(null)
  const [teacherDueDate, setTeacherDueDate] = useState('')
  const [submittingBorrow, setSubmittingBorrow] = useState(false)
  const [loadingBorrowerTransactions, setLoadingBorrowerTransactions] = useState(false)

  // Returning
  const [returnCopy, setReturnCopy] = useState(null)
  const [returnTransaction, setReturnTransaction] = useState(null)
  const [confirmReturn, setConfirmReturn] = useState(false)
  const [submittingReturn, setSubmittingReturn] = useState(false)
  const [returnedCondition, setReturnedCondition] = useState('')

  // General
  const [loadingBorrowers, setLoadingBorrowers] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [scanMessage, setScanMessage] = useState('')
  const [borrowerListError, setBorrowerListError] = useState('')

  const isBorrow = activeTab === 'borrow'
  const selectedType = getProfileType(selectedBorrower)

  // Student due date: 3 days from today.
  // If the calculated due date falls on Sunday, move it to Monday.
  const studentDueDate = useMemo(() => {
    const date = getToday()
    date.setDate(date.getDate() + 3)

    if (date.getDay() === 0) {
      date.setDate(date.getDate() + 1)
    }

    return toDateInput(date)
  }, [])

  const dueDate =
    selectedType === 'STUDENT'
      ? studentDueDate
      : teacherDueDate

  // Borrower search
  const filteredBorrowers = useMemo(() => {
    const search = borrowerSearch.trim().toLowerCase()

    if (!search) return borrowers

    return borrowers.filter((profile) => {
      const name = (profile.fullName || '').toLowerCase()
      const usn = (profile.usn || '').toLowerCase()

      return name.includes(search) || usn.includes(search)
    })
  }, [borrowers, borrowerSearch])

  // Student borrowing information
  const studentTransactions = useMemo(
    () => getTransactions(selectedBorrower),
    [selectedBorrower]
  )

  const activeStudentTransactions = useMemo(() => {
    return studentTransactions.filter(
      (transaction) =>
        !transaction.returnedAt &&
        transaction.status !== 'RETURNED'
    )
  }, [studentTransactions])

  const activeStudentCount = activeStudentTransactions.length

  const hasStudentOverdue = useMemo(() => {
    const now = new Date()

    return activeStudentTransactions.some(
      (transaction) => new Date(transaction.dueDate) < now
    )
  }, [activeStudentTransactions])

  const studentLimitReached =
    selectedType === 'STUDENT' && activeStudentCount >= 3

  const cannotBorrow =
    selectedType === 'STUDENT' &&
    (studentLimitReached || hasStudentOverdue)

  // -----------------------------------------
  // LOAD BORROWERS
  // -----------------------------------------

  const fetchBorrowers = useCallback(async () => {
    setLoadingBorrowers(true)
    setBorrowerListError('')

    try {
      const data = await apiRequest('/profiles/members')
      const list = getList(data)

      setBorrowers(
        list.filter(
          (profile) =>
            ['STUDENT', 'TEACHER'].includes(profile.role) &&
            profile.approvalStatus === 'APPROVED'
        )
      )
    } catch (err) {
      setBorrowerListError(err.message)
    } finally {
      setLoadingBorrowers(false)
    }
  }, [])

  useEffect(() => {
    fetchBorrowers()
  }, [fetchBorrowers])

  // -----------------------------------------
  // LOAD SELECTED BORROWER TRANSACTIONS
  // -----------------------------------------

  const fetchBorrowerTransactions = async (profile) => {
    setLoadingBorrowerTransactions(true)
    setSelectedBorrower(null)
    setError('')

    try {
      const data = await apiRequest(
        `/profiles/${profile.id}/transactions`
      )

      setSelectedBorrower({
        ...profile,
        borrowTransactions: Array.isArray(data?.transactions)
          ? data.transactions
          : [],
      })
    } catch (err) {
      setError(
        `Could not load borrowing history: ${err.message}`
      )
    } finally {
      setLoadingBorrowerTransactions(false)
    }
  }

  // -----------------------------------------
  // MANUAL BOOK SEARCH
  // -----------------------------------------

  const openManualSearch = () => {
    setScanning(false)
    setScanMessage('')
    setError('')
    setSuccess('')

    setManualSearchOpen(true)
    setManualSearch('')
    setManualBooks([])
    setSelectedManualBook(null)
    setManualCopies([])
    setManualSearchError('')
  }

  const closeManualSearch = () => {
    setManualSearchOpen(false)
    setManualSearch('')
    setManualBooks([])
    setSelectedManualBook(null)
    setManualCopies([])
    setManualSearchError('')
  }

  const searchManualBooks = async (event) => {
    event?.preventDefault()

    setManualLoading(true)
    setManualSearchError('')
    setManualBooks([])
    setSelectedManualBook(null)
    setManualCopies([])

    try {
      const query = manualSearch.trim()
      const endpoint = query
        ? `/books?search=${encodeURIComponent(query)}`
        : '/books'

      const response = await apiRequest(endpoint)
      const books = Array.isArray(response?.data)
        ? response.data
        : []

      setManualBooks(books)
    } catch (err) {
      setManualSearchError(err.message)
    } finally {
      setManualLoading(false)
    }
  }

  // Retrieve the individual book because getBookById includes
  // the complete copy records, including their IDs.
  const selectManualBook = async (book) => {
    setSelectedManualBook(book)
    setManualCopies([])
    setManualCopiesLoading(true)
    setManualSearchError('')

    try {
      const response = await apiRequest(`/books/${book.id}`)
      const fullBook = response?.data

      if (!fullBook) {
        throw new Error('Could not retrieve this book.')
      }

      const copies = Array.isArray(fullBook.copies)
        ? fullBook.copies
        : []

      if (isBorrow) {
        const availableCopies = copies.filter(
          (copy) =>
            copy.available === true &&
            copy.status !== 'MISSING' &&
            copy.status !== 'DAMAGED'
        )

        setManualCopies(
          availableCopies.map((copy) => ({
            ...copy,
            book: fullBook,
          }))
        )
      } else {
        const borrowedCopies = copies.filter(
          (copy) =>
            copy.available === false &&
            copy.status !== 'MISSING' &&
            copy.status !== 'DAMAGED'
        )

        const verifiedCopies = await Promise.all(
          borrowedCopies.map(async (copy) => {
            try {
              const transactionResponse = await apiRequest(
                `/borrow/active/${copy.id}`
              )

              const transaction = getTransaction(transactionResponse)

              if (!transaction || transaction.returnedAt) {
                return null
              }

              return {
                ...copy,
                book: fullBook,
                activeTransaction: transaction,
              }
            } catch {
              return null
            }
          })
        )

        setManualCopies(verifiedCopies.filter(Boolean))
      }
    } catch (err) {
      setManualSearchError(err.message)
    } finally {
      setManualCopiesLoading(false)
    }
  }

  const selectManualCopy = (copy) => {
    setError('')
    setSuccess('')
    setScanMessage('')

    if (isBorrow) {
      setBorrowCopy(copy)
      setBorrowIdentification('MANUAL')

      setSelectedBorrower(null)
      setBorrowerSearch('')
      setTeacherDueDate('')
    } else {
      setReturnCopy(copy)
      setReturnTransaction(copy.activeTransaction)
      setReturnIdentification('MANUAL')
      setReturnedCondition('')
      setConfirmReturn(false)
    }

    closeManualSearch()
  }

  // -----------------------------------------
  // RFID STATUS AND SCAN EVENTS
  // -----------------------------------------

  useEffect(() => {
    const handleStatus = (data) => {
      setRfidConnected(Boolean(data?.connected))
    }

    const handleConnect = () => {
      socket.emit('get-rfid-status')
    }

    const handleRFIDResult = async (result) => {
      if (!scanning || !result || result.ignored) return

      const type = result.type

      const invalidTypes = [
        'BOOK_COPY_NOT_FOUND',
        'COPY_MISSING',
        'COPY_DAMAGED',
        'COPY_UNAVAILABLE',
      ]

      if (invalidTypes.includes(type)) {
        setScanning(false)
        setScanMessage('')
        setError(
          result.message || 'This RFID tag cannot be processed.'
        )
        return
      }

      if (
        type !== 'COPY_AVAILABLE' &&
        type !== 'COPY_BORROWED'
      ) {
        return
      }

      setScanning(false)
      setError('')
      setSuccess('')
      setScanMessage('RFID tag detected.')

      const copy = result.copy

      if (!copy?.id) {
        setError('The RFID scan did not return a valid book copy.')
        return
      }

      if (isBorrow) {
        if (type !== 'COPY_AVAILABLE') {
          setBorrowCopy(null)
          setError('This book copy is already borrowed.')
          return
        }

        setBorrowCopy(copy)
        setBorrowIdentification('RFID')
        setSelectedBorrower(null)
        setBorrowerSearch('')
        setTeacherDueDate('')
        return
      }

      if (type !== 'COPY_BORROWED') {
        setReturnCopy(null)
        setReturnTransaction(null)
        setReturnedCondition('')
        setError('This book is not currently borrowed.')
        return
      }

      setReturnCopy(copy)
      setReturnIdentification('RFID')
      setReturnTransaction(null)
      setReturnedCondition('')
      setConfirmReturn(false)

      try {
        const data = await apiRequest(
          `/borrow/active/${copy.id}`
        )

        const transaction = getTransaction(data)

        if (!transaction || transaction.returnedAt) {
          setReturnCopy(null)
          setError('No active borrowing transaction was found.')
          return
        }

        setReturnTransaction(transaction)
      } catch (err) {
        setReturnCopy(null)
        setError(err.message)
      }
    }

    socket.on('rfid-status', handleStatus)
    socket.on('rfid-result', handleRFIDResult)
    socket.on('connect', handleConnect)

    if (socket.connected) {
      socket.emit('get-rfid-status')
    }

    return () => {
      socket.off('rfid-status', handleStatus)
      socket.off('rfid-result', handleRFIDResult)
      socket.off('connect', handleConnect)
    }
  }, [scanning, isBorrow])

  // -----------------------------------------
  // SCANNING
  // -----------------------------------------

  const startScan = () => {
    setError('')
    setSuccess('')
    setScanMessage('')
    setManualSearchOpen(false)

    if (!socket.connected) {
      setError('Unable to connect to the RFID service.')
      return
    }

    if (rfidConnected !== true) {
      setError('The physical RFID reader is not connected.')
      return
    }

    setBorrowCopy(null)
    setBorrowIdentification('')
    setSelectedBorrower(null)

    setReturnCopy(null)
    setReturnIdentification('')
    setReturnTransaction(null)
    setReturnedCondition('')
    setConfirmReturn(false)

    setScanning(true)
    setScanMessage('Waiting for RFID scan...')
  }

  const stopScan = () => {
    setScanning(false)
    setScanMessage('')
  }

  // -----------------------------------------
  // TAB CHANGE
  // -----------------------------------------

  const changeTab = (tab) => {
    setActiveTab(tab)
    setScanning(false)

    setBorrowCopy(null)
    setBorrowIdentification('')
    setSelectedBorrower(null)
    setBorrowerSearch('')
    setTeacherDueDate('')
    setLoadingBorrowerTransactions(false)

    setReturnCopy(null)
    setReturnIdentification('')
    setReturnTransaction(null)
    setReturnedCondition('')
    setConfirmReturn(false)

    setManualSearchOpen(false)
    setManualSearch('')
    setManualBooks([])
    setSelectedManualBook(null)
    setManualCopies([])

    setError('')
    setSuccess('')
    setScanMessage('')
    setManualSearchError('')
  }

  // -----------------------------------------
  // BORROW BOOK
  // -----------------------------------------

  const handleBorrow = async () => {
    if (!borrowCopy || !selectedBorrower) {
      setError('Select a book copy and a borrower first.')
      return
    }

    if (selectedType === 'STUDENT') {
      if (studentLimitReached) {
        setError(
          'This student has already reached the maximum of 3 active books.'
        )
        return
      }

      if (hasStudentOverdue) {
        setError(
          'This student has an overdue book and cannot borrow another book.'
        )
        return
      }
    }

    if (selectedType === 'TEACHER' && !teacherDueDate) {
      setError('Please select the teacher’s due date.')
      return
    }

    if (!dueDate) {
      setError('A due date is required.')
      return
    }

    setSubmittingBorrow(true)
    setError('')
    setSuccess('')

    try {
      await apiRequest('/borrow/borrow', {
        method: 'POST',
        body: JSON.stringify({
          bookCopyId: borrowCopy.id,
          profileId: selectedBorrower.id,
          dueDate: new Date(`${dueDate}T23:59:59`).toISOString(),
        }),
      })

      setSuccess(
        `${getBookTitle(borrowCopy)} was successfully borrowed by ${getProfileName(selectedBorrower)}.`
      )

      setBorrowCopy(null)
      setBorrowIdentification('')
      setSelectedBorrower(null)
      setBorrowerSearch('')
      setTeacherDueDate('')

      fetchBorrowers()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmittingBorrow(false)
    }
  }

  // -----------------------------------------
  // RETURN BOOK
  // -----------------------------------------

  const handleReturn = async () => {
    if (!returnCopy || !returnTransaction) {
      setError('There is no active borrowing transaction to return.')
      return
    }

    if (!returnedCondition) {
      setError('Please evaluate and select the book condition.')
      return
    }

    setSubmittingReturn(true)
    setError('')
    setSuccess('')

    try {
      await apiRequest('/borrow/return', {
        method: 'POST',
        body: JSON.stringify({
          bookCopyId: returnCopy.id,
          returnedCondition,
        }),
      })

      setSuccess(
        returnedCondition === 'DAMAGED'
          ? `${getBookTitle(returnCopy)} was returned and marked as DAMAGED. The librarian must handle the replacement procedure separately.`
          : `${getBookTitle(returnCopy)} has been successfully returned in GOOD condition.`
      )

      setReturnCopy(null)
      setReturnIdentification('')
      setReturnTransaction(null)
      setReturnedCondition('')
      setConfirmReturn(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmittingReturn(false)
    }
  }

  const borrowerProfile = getTransactionProfile(returnTransaction)

  // -----------------------------------------
  // UI
  // -----------------------------------------

  return (
    <div className="min-h-screen bg-[#F5F7FB] p-4 sm:p-6 lg:p-8 space-y-6">

      {/* HEADER */}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#1746A2] text-white flex items-center justify-center">
            <ArrowRightLeft size={22} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-gray-800">
              Borrowing & Returns
            </h1>
            <p className="text-sm text-gray-500">
              Manage book borrowing and returning transactions
            </p>
          </div>
        </div>

        <div
          className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium ${
            rfidConnected === true
              ? 'bg-green-50 border-green-200 text-green-700'
              : rfidConnected === false
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-amber-50 border-amber-200 text-amber-700'
          }`}
        >
          {rfidConnected === true ? (
            <Wifi size={17} />
          ) : rfidConnected === false ? (
            <WifiOff size={17} />
          ) : (
            <Loader2 size={17} className="animate-spin" />
          )}

          {rfidConnected === true
            ? 'RFID Reader Connected'
            : rfidConnected === false
              ? 'RFID Reader Disconnected'
              : 'Checking RFID Reader'}
        </div>
      </div>

      {/* TABS */}

      <div className="bg-white rounded-xl border border-gray-200 p-2 shadow-sm flex gap-2">
        <button
          type="button"
          onClick={() => changeTab('borrow')}
          className={`flex-1 flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition ${
            isBorrow
              ? 'bg-[#1746A2] text-white shadow-sm'
              : 'text-gray-600 hover:bg-blue-50 hover:text-[#1746A2]'
          }`}
        >
          <BookOpen size={18} />
          Borrow
        </button>

        <button
          type="button"
          onClick={() => changeTab('return')}
          className={`flex-1 flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition ${
            !isBorrow
              ? 'bg-[#D62828] text-white shadow-sm'
              : 'text-gray-600 hover:bg-red-50 hover:text-[#D62828]'
          }`}
        >
          <RotateCcw size={18} />
          Return
        </button>
      </div>

      {/* STATS */}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard
          icon={BookOpen}
          label="Current Operation"
          value={isBorrow ? 'Borrowing' : 'Returning'}
          color={isBorrow ? COLORS.blue : COLORS.red}
        />

        <StatCard
          icon={ScanLine}
          label="RFID Scanner"
          value={scanning ? 'Waiting for Scan' : 'Ready'}
          color={scanning ? COLORS.red : COLORS.blue}
        />
      </div>

      {/* ALERTS */}

      {error && (
        <StatusMessage type="error">
          {error}
        </StatusMessage>
      )}

      {success && (
        <StatusMessage type="success">
          {success}
        </StatusMessage>
      )}

      {/* MAIN CONTENT */}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* SCANNER AND MANUAL SEARCH */}

        <div className="lg:col-span-1 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div
            className="px-5 py-4 border-b border-gray-200"
            style={{
              backgroundColor: isBorrow ? '#EFF6FF' : '#FEF2F2',
            }}
          >
            <h2 className="font-bold text-gray-800 flex items-center gap-2">
              <ScanLine
                size={19}
                color={isBorrow ? COLORS.blue : COLORS.red}
              />
              Identify Book Copy
            </h2>

            <p className="text-sm text-gray-500 mt-1">
              {isBorrow
                ? 'Scan an RFID tag or manually select a book copy.'
                : 'Scan an RFID tag or manually locate a borrowed copy.'}
            </p>
          </div>

          <div className="p-5 space-y-4">

            {/* RFID SCANNER */}

            <div
              className={`min-h-[170px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center p-5 ${
                scanning
                  ? 'border-red-300 bg-red-50'
                  : 'border-gray-200 bg-gray-50'
              }`}
            >
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-3 ${
                  scanning
                    ? 'bg-red-100 text-[#D62828]'
                    : 'bg-blue-100 text-[#1746A2]'
                }`}
              >
                {scanning ? (
                  <Loader2 size={30} className="animate-spin" />
                ) : (
                  <ScanLine size={30} />
                )}
              </div>

              <p className="font-semibold text-gray-800">
                {scanning ? 'Waiting for RFID scan' : 'RFID Scanner'}
              </p>

              <p className="text-xs text-gray-500 mt-1">
                {scanning
                  ? 'Place the book near the RFID reader.'
                  : 'Place a registered book near the RFID reader.'}
              </p>

              {scanMessage && (
                <p className="text-xs text-[#1746A2] mt-3 font-medium">
                  {scanMessage}
                </p>
              )}
            </div>

            {scanning ? (
              <button
                type="button"
                onClick={stopScan}
                className="w-full py-3 rounded-lg border border-red-200 bg-red-50 text-[#D62828] hover:bg-red-100 font-semibold transition flex items-center justify-center gap-2"
              >
                <X size={18} />
                Stop Scanning
              </button>
            ) : (
              <button
                type="button"
                onClick={startScan}
                disabled={rfidConnected !== true || manualSearchOpen}
                className={`w-full py-3 rounded-lg text-white font-semibold transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                  isBorrow
                    ? 'bg-[#1746A2] hover:bg-[#123780]'
                    : 'bg-[#D62828] hover:bg-[#B71C1C]'
                }`}
              >
                <ScanLine size={18} />
                Start RFID Scanning
              </button>
            )}

            <div className="flex items-center gap-3">
              <div className="h-px bg-gray-200 flex-1" />
              <span className="text-xs text-gray-400 font-medium">
                OR
              </span>
              <div className="h-px bg-gray-200 flex-1" />
            </div>

            {/* MANUAL SEARCH BUTTON */}

            {!manualSearchOpen && (
              <button
                type="button"
                onClick={openManualSearch}
                disabled={scanning}
                className="w-full py-3 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 font-semibold transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Hand size={18} />
                Manual Book Copy Search
              </button>
            )}

            {/* MANUAL SEARCH PANEL */}

            {manualSearchOpen && (
              <div className="border border-gray-200 rounded-xl p-4 space-y-4">

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-gray-800">
                      Manual Selection
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Search by book title or ISBN.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={closeManualSearch}
                    className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                    title="Close manual search"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* SEARCH BOOKS */}

                <form
                  onSubmit={searchManualBooks}
                  className="space-y-2"
                >
                  <div className="relative">
                    <Search
                      size={17}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />

                    <input
                      type="text"
                      value={manualSearch}
                      onChange={(e) => setManualSearch(e.target.value)}
                      placeholder="Enter book title or ISBN..."
                      className="w-full pl-10 pr-3 py-3 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#1746A2] text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={manualLoading}
                    className={`w-full py-2.5 rounded-lg text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 ${
                      isBorrow
                        ? 'bg-[#1746A2] hover:bg-[#123780]'
                        : 'bg-[#D62828] hover:bg-[#B71C1C]'
                    }`}
                  >
                    {manualLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Search size={16} />
                    )}
                    Search Books
                  </button>
                </form>

                {manualSearchError && (
                  <StatusMessage type="error">
                    {manualSearchError}
                  </StatusMessage>
                )}

                {/* BOOK RESULTS */}

                {!selectedManualBook && manualBooks.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-gray-500">
                      SEARCH RESULTS ({manualBooks.length})
                    </p>

                    <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                      {manualBooks.map((book) => (
                        <button
                          type="button"
                          key={book.id}
                          onClick={() => selectManualBook(book)}
                          className="w-full flex items-center gap-3 p-3 text-left hover:bg-blue-50 transition"
                        >
                          <div className="w-9 h-9 rounded-lg bg-blue-100 text-[#1746A2] flex items-center justify-center shrink-0">
                            <BookOpen size={18} />
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-800 truncate">
                              {book.title}
                            </p>
                            <p className="text-xs text-gray-500 truncate">
                              {book.author || 'Unknown author'}
                            </p>
                            <p className="text-xs text-gray-400 mt-1">
                              ISBN: {book.isbn || 'Not registered'}
                            </p>
                          </div>

                          <ChevronRight
                            size={18}
                            className="text-gray-400 shrink-0"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!manualLoading &&
                  manualBooks.length === 0 &&
                  manualSearchError === '' &&
                  manualSearch.trim() !== '' && (
                    <p className="text-sm text-gray-500 text-center py-3">
                      No matching books found. Search for a title or ISBN.
                    </p>
                  )}

                {/* SELECTED BOOK AND COPIES */}

                {selectedManualBook && (
                  <div className="space-y-3">

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedManualBook(null)
                        setManualCopies([])
                        setManualSearchError('')
                      }}
                      className="text-xs text-[#1746A2] font-semibold flex items-center gap-1 hover:underline"
                    >
                      <ArrowLeft size={14} />
                      Back to book results
                    </button>

                    <div className="rounded-lg bg-gray-50 border border-gray-200 p-3">
                      <p className="text-sm font-bold text-gray-800">
                        {selectedManualBook.title}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {selectedManualBook.author || 'Unknown author'}
                      </p>
                    </div>

                    <p className="text-xs font-semibold text-gray-600">
                      {isBorrow
                        ? 'AVAILABLE COPIES'
                        : 'CURRENTLY BORROWED COPIES'}
                    </p>

                    {manualCopiesLoading && (
                      <div className="flex items-center justify-center gap-2 py-5 text-sm text-gray-500">
                        <Loader2 size={18} className="animate-spin" />
                        {isBorrow
                          ? 'Loading available copies...'
                          : 'Checking active borrowing transactions...'}
                      </div>
                    )}

                    {!manualCopiesLoading && manualCopies.length > 0 && (
                      <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                        {manualCopies.map((copy, index) => (
                          <button
                            type="button"
                            key={copy.id}
                            onClick={() => selectManualCopy(copy)}
                            className="w-full p-3 text-left hover:bg-blue-50 transition"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-gray-800">
                                  Copy {index + 1}
                                </p>

                                <p className="text-xs text-gray-500 mt-1">
                                  RFID: {copy.rfidTag || 'No RFID tag'}
                                </p>
                              </div>

                              <span
                                className={`text-[10px] px-2 py-1 rounded-full font-bold shrink-0 ${
                                  isBorrow
                                    ? 'bg-green-100 text-green-700'
                                    : 'bg-amber-100 text-amber-700'
                                }`}
                              >
                                {isBorrow ? 'AVAILABLE' : 'BORROWED'}
                              </span>
                            </div>

                            {!isBorrow && copy.activeTransaction && (
                              <p className="text-xs text-gray-500 mt-2">
                                Borrower: {
                                  getTransactionProfile(copy.activeTransaction)?.fullName ||
                                  'Unavailable'
                                }
                              </p>
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    {!manualCopiesLoading && manualCopies.length === 0 && (
                      <div className="text-center py-5 bg-gray-50 rounded-lg border border-gray-200">
                        <BookOpen
                          size={23}
                          className="mx-auto text-gray-400"
                        />
                        <p className="text-sm font-medium text-gray-600 mt-2">
                          {isBorrow
                            ? 'No available copies'
                            : 'No active borrowed copies'}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          {isBorrow
                            ? 'All copies of this book may already be borrowed.'
                            : 'There are no copies with active borrowing transactions.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* MANUAL VERIFICATION NOTICE */}

                <StatusMessage type="warning">
                  The librarian must physically verify that the selected book matches the book copy shown in the system before proceeding.
                </StatusMessage>
              </div>
            )}

            <div className="text-xs text-gray-500 flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              {isBorrow
                ? 'Only available and valid book copies can be borrowed.'
                : 'Only copies with an active borrowing transaction can be returned.'}
            </div>
          </div>
        </div>

        {/* DETAILS */}

        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200">
            <h2 className="font-bold text-gray-800">
              {isBorrow ? 'Borrowing Details' : 'Return Details'}
            </h2>

            <p className="text-sm text-gray-500 mt-1">
              {isBorrow
                ? 'Review the selected book and assign a borrower.'
                : 'Review the active borrowing transaction before returning.'}
            </p>
          </div>

          <div className="p-5 space-y-5">

            {/* BORROW TAB */}

            {isBorrow && (
              <>
                {/* SELECTED BOOK */}

                {borrowCopy ? (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-lg bg-white border border-blue-100 flex items-center justify-center text-[#1746A2] shrink-0">
                        <BookOpen size={23} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-bold text-gray-800">
                            {getBookTitle(borrowCopy)}
                          </h3>

                          <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700 font-semibold">
                            Available
                          </span>
                        </div>

                        <p className="text-sm text-gray-600 mt-1">
                          {getBookAuthor(borrowCopy)}
                        </p>

                        <p className="text-xs text-gray-500 mt-2">
                          RFID: {borrowCopy.rfidTag || 'No RFID tag'}
                        </p>

                        <p className="text-xs font-semibold mt-2 text-[#1746A2]">
                          Identification: {
                            borrowIdentification === 'MANUAL'
                              ? 'Manual Selection'
                              : 'RFID Scan'
                          }
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setBorrowCopy(null)
                          setBorrowIdentification('')
                          setSelectedBorrower(null)
                        }}
                        className="text-gray-400 hover:text-red-600"
                        title="Remove selected book"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    {borrowIdentification === 'MANUAL' && (
                      <div className="mt-3">
                        <StatusMessage type="warning">
                          Manually selected copy. Verify the physical book before confirming the borrowing transaction.
                        </StatusMessage>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-5 text-center">
                    <BookOpen size={28} className="mx-auto text-gray-400" />
                    <p className="text-sm font-medium text-gray-600 mt-2">
                      No book selected yet
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Scan an RFID tag or use manual book copy search.
                    </p>
                  </div>
                )}

                {/* BORROWER */}

                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-semibold text-gray-700">
                      Select Borrower
                    </label>
                    <p className="text-xs text-gray-500 mt-1">
                      Search for an approved student or teacher.
                    </p>
                  </div>

                  <div className="relative">
                    <Search
                      size={18}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />

                    <input
                      type="text"
                      value={borrowerSearch}
                      onChange={(e) => {
                        setBorrowerSearch(e.target.value)
                        setSelectedBorrower(null)
                      }}
                      disabled={!borrowCopy || loadingBorrowerTransactions}
                      placeholder="Search by name or USN..."
                      className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#1746A2] disabled:bg-gray-100 disabled:cursor-not-allowed"
                    />
                  </div>

                  {borrowerListError && (
                    <StatusMessage type="error">
                      Could not load borrowers: {borrowerListError}
                    </StatusMessage>
                  )}

                  {loadingBorrowers && (
                    <div className="flex items-center gap-2 text-sm text-gray-500 py-3">
                      <Loader2 size={16} className="animate-spin" />
                      Loading borrowers...
                    </div>
                  )}

                  {loadingBorrowerTransactions && (
                    <div className="flex items-center gap-2 text-sm text-gray-500 py-3">
                      <Loader2 size={16} className="animate-spin" />
                      Loading borrower's borrowing history...
                    </div>
                  )}

                  {!loadingBorrowers &&
                    !loadingBorrowerTransactions &&
                    borrowCopy &&
                    !selectedBorrower &&
                    filteredBorrowers.length > 0 && (
                      <div className="max-h-52 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                        {filteredBorrowers.slice(0, 30).map((profile) => {
                          const type = getProfileType(profile)

                          return (
                            <button
                              type="button"
                              key={profile.id}
                              onClick={() => {
                                setBorrowerSearch('')
                                setTeacherDueDate('')
                                fetchBorrowerTransactions(profile)
                              }}
                              className="w-full flex items-center gap-3 p-3 text-left hover:bg-blue-50 transition"
                            >
                              <div className="w-9 h-9 rounded-full bg-blue-100 text-[#1746A2] flex items-center justify-center shrink-0">
                                {type === 'STUDENT' ? (
                                  <GraduationCap size={18} />
                                ) : (
                                  <Users size={18} />
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-gray-800 truncate">
                                  {profile.fullName}
                                </p>
                                <p className="text-xs text-gray-500 truncate">
                                  {profile.usn || 'No USN registered'}
                                </p>
                              </div>

                              <span
                                className={`text-[10px] font-bold px-2 py-1 rounded-full ${
                                  type === 'STUDENT'
                                    ? 'bg-blue-100 text-[#1746A2]'
                                    : 'bg-red-100 text-[#D62828]'
                                }`}
                              >
                                {type}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    )}

                  {!loadingBorrowers &&
                    !loadingBorrowerTransactions &&
                    borrowCopy &&
                    borrowerSearch &&
                    filteredBorrowers.length === 0 && (
                      <p className="text-sm text-gray-500 py-3 text-center">
                        No matching student or teacher found.
                      </p>
                    )}

                  {selectedBorrower && (
                    <div className="border border-blue-200 bg-blue-50 rounded-xl p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-white text-[#1746A2] flex items-center justify-center shrink-0">
                            <UserRound size={20} />
                          </div>

                          <div className="min-w-0">
                            <p className="font-semibold text-gray-800 truncate">
                              {selectedBorrower.fullName}
                            </p>
                            <p className="text-xs text-gray-500">
                              {selectedBorrower.usn || 'No USN registered'}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedBorrower(null)}
                          className="text-gray-400 hover:text-red-600"
                          title="Change borrower"
                        >
                          <X size={18} />
                        </button>
                      </div>

                      <div className="mt-3 pt-3 border-t border-blue-200 flex items-center justify-between">
                        <span className="text-xs text-gray-600">
                          Account Type
                        </span>

                        <span
                          className={`text-xs font-bold px-2 py-1 rounded-full ${
                            selectedType === 'STUDENT'
                              ? 'bg-blue-100 text-[#1746A2]'
                              : 'bg-red-100 text-[#D62828]'
                          }`}
                        >
                          {selectedType}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* DUE DATE */}

                {selectedBorrower && (
                  <div className="space-y-3">
                    <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                      <CalendarDays size={17} className="text-[#1746A2]" />
                      Borrowing Due Date
                    </label>

                    {selectedType === 'STUDENT' ? (
                      <div className="border border-blue-200 bg-blue-50 rounded-lg p-4">
                        <p className="text-xs text-gray-500">
                          Automatically calculated for students
                        </p>

                        <p className="font-bold text-[#1746A2] mt-1">
                          {formatDate(dueDate)}
                        </p>

                        <p className="text-xs text-gray-500 mt-1">
                          3 days from today, excluding Sundays.
                        </p>
                      </div>
                    ) : (
                      <div>
                        <input
                          type="date"
                          value={teacherDueDate}
                          min={toDateInput(getToday())}
                          onChange={(e) => setTeacherDueDate(e.target.value)}
                          className="w-full px-4 py-3 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#1746A2]"
                        />

                        <p className="text-xs text-gray-500 mt-2">
                          Select the semester-end due date manually.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* STUDENT LIMIT */}

                {selectedType === 'STUDENT' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg bg-gray-50 border border-gray-200 p-3">
                        <p className="text-xs text-gray-500">
                          Active Borrowed Books
                        </p>

                        <p className="text-xl font-bold text-gray-800 mt-1">
                          {activeStudentCount} / 3
                        </p>
                      </div>

                      <div className="rounded-lg bg-gray-50 border border-gray-200 p-3">
                        <p className="text-xs text-gray-500">
                          Overdue Status
                        </p>

                        <p
                          className={`text-sm font-bold mt-2 ${
                            hasStudentOverdue ? 'text-red-600' : 'text-green-700'
                          }`}
                        >
                          {hasStudentOverdue
                            ? 'Has Overdue Book'
                            : 'No Overdue Books'}
                        </p>
                      </div>
                    </div>

                    {studentLimitReached && (
                      <StatusMessage type="error">
                        This student has reached the maximum of 3 active borrowed books.
                      </StatusMessage>
                    )}

                    {hasStudentOverdue && (
                      <StatusMessage type="error">
                        This student has an overdue book and cannot borrow another book.
                      </StatusMessage>
                    )}
                  </div>
                )}

                {selectedType === 'TEACHER' && (
                  <StatusMessage type="info">
                    Teachers have no active-book borrowing limit. Their due date is selected manually.
                  </StatusMessage>
                )}

                {/* CONFIRM BORROW */}

                <button
                  type="button"
                  onClick={handleBorrow}
                  disabled={
                    !borrowCopy ||
                    !selectedBorrower ||
                    !dueDate ||
                    cannotBorrow ||
                    submittingBorrow ||
                    loadingBorrowerTransactions
                  }
                  className="w-full py-3 rounded-lg bg-[#1746A2] hover:bg-[#123780] text-white font-semibold transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submittingBorrow ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <CheckCircle2 size={18} />
                  )}

                  {submittingBorrow
                    ? 'Processing Borrow...'
                    : 'Confirm Borrowing'}
                </button>
              </>
            )}

            {/* RETURN TAB */}

            {!isBorrow && (
              <>
                {returnCopy && returnTransaction ? (
                  <>
                    {/* BOOK DETAILS */}

                    <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-lg bg-white border border-red-100 flex items-center justify-center text-[#D62828] shrink-0">
                          <BookOpen size={23} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-bold text-gray-800">
                              {getBookTitle(returnCopy)}
                            </h3>

                            <span className="text-xs px-2 py-1 rounded-full bg-amber-100 text-amber-700 font-semibold">
                              Currently Borrowed
                            </span>
                          </div>

                          <p className="text-sm text-gray-600 mt-1">
                            {getBookAuthor(returnCopy)}
                          </p>

                          <p className="text-xs text-gray-500 mt-2">
                            RFID: {returnCopy.rfidTag || 'No RFID tag'}
                          </p>

                          <p className="text-xs font-semibold mt-2 text-[#D62828]">
                            Identification: {
                              returnIdentification === 'MANUAL'
                                ? 'Manual Selection'
                                : 'RFID Scan'
                            }
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setReturnCopy(null)
                            setReturnIdentification('')
                            setReturnTransaction(null)
                            setReturnedCondition('')
                            setConfirmReturn(false)
                          }}
                          className="text-gray-400 hover:text-red-600"
                          title="Remove selected book"
                        >
                          <X size={18} />
                        </button>
                      </div>

                      {returnIdentification === 'MANUAL' && (
                        <div className="mt-3">
                          <StatusMessage type="warning">
                            Manually selected copy. Verify that the physical book matches this record before processing its return.
                          </StatusMessage>
                        </div>
                      )}
                    </div>

                    {/* TRANSACTION DETAILS */}

                    <div className="border border-gray-200 rounded-xl p-4 space-y-3">
                      <h3 className="text-sm font-bold text-gray-800">
                        Borrowing Transaction
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs text-gray-500">Borrower</p>
                          <p className="text-sm font-semibold text-gray-800 mt-1">
                            {borrowerProfile?.fullName || 'Unavailable'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">Borrowed Date</p>
                          <p className="text-sm font-semibold text-gray-800 mt-1">
                            {formatDate(returnTransaction.borrowedAt)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">Due Date</p>
                          <p className="text-sm font-semibold text-gray-800 mt-1">
                            {formatDate(returnTransaction.dueDate)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">Transaction Status</p>
                          <p className="text-sm font-semibold text-amber-700 mt-1">
                            Active Borrowing
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* RETURN CONFIRMATION */}

                    {!confirmReturn ? (
                      <>
                        <StatusMessage type="warning">
                          Verify that the physical book matches the selected copy and transaction details before processing its return.
                        </StatusMessage>

                        <button
                          type="button"
                          onClick={() => setConfirmReturn(true)}
                          className="w-full py-3 rounded-lg bg-[#D62828] hover:bg-[#B71C1C] text-white font-semibold transition flex items-center justify-center gap-2"
                        >
                          <RotateCcw size={18} />
                          Proceed to Confirm Return
                        </button>
                      </>
                    ) : (
                      <div className="border border-red-200 bg-red-50 rounded-xl p-4 space-y-4">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-full bg-red-100 text-[#D62828] flex items-center justify-center shrink-0">
                            <AlertCircle size={21} />
                          </div>

                          <div>
                            <h3 className="font-bold text-gray-800">
                              Confirm Book Return
                            </h3>

                            <p className="text-sm text-gray-600 mt-1">
                              Inspect the physical book and select its condition before completing the return.
                            </p>
                          </div>
                        </div>

                        {/* BOOK CONDITION EVALUATION */}

                        <div className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
                          <div>
                            <h4 className="text-sm font-bold text-gray-800">
                              Evaluate Book Condition
                            </h4>

                            <p className="text-xs text-gray-500 mt-1">
                              Inspect the physical book before completing the return.
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                              type="button"
                              onClick={() => setReturnedCondition('GOOD')}
                              disabled={submittingReturn}
                              className={`p-4 rounded-lg border-2 text-left transition ${
                                returnedCondition === 'GOOD'
                                  ? 'border-green-500 bg-green-50'
                                  : 'border-gray-200 hover:border-green-300'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <CheckCircle2 size={20} className="text-green-600" />
                                <span className="font-bold text-gray-800">
                                  Good Condition
                                </span>
                              </div>

                              <p className="text-xs text-gray-500 mt-2">
                                Book is returned without damage and is suitable for borrowing again.
                              </p>

                              {returnedCondition === 'GOOD' && (
                                <p className="text-xs font-bold text-green-700 mt-3">
                                  Selected
                                </p>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => setReturnedCondition('DAMAGED')}
                              disabled={submittingReturn}
                              className={`p-4 rounded-lg border-2 text-left transition ${
                                returnedCondition === 'DAMAGED'
                                  ? 'border-red-500 bg-red-50'
                                  : 'border-gray-200 hover:border-red-300'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <AlertCircle size={20} className="text-red-600" />
                                <span className="font-bold text-gray-800">
                                  Damaged
                                </span>
                              </div>

                              <p className="text-xs text-gray-500 mt-2">
                                Book has physical damage and must not be made available for borrowing.
                              </p>

                              {returnedCondition === 'DAMAGED' && (
                                <p className="text-xs font-bold text-red-700 mt-3">
                                  Selected
                                </p>
                              )}
                            </button>
                          </div>

                          {returnedCondition === 'DAMAGED' && (
                            <StatusMessage type="warning">
                              This copy will be marked as DAMAGED and unavailable for future borrowing. The librarian must handle the book replacement procedure separately.
                            </StatusMessage>
                          )}

                          {!returnedCondition && (
                            <StatusMessage type="warning">
                              Select the book's condition before confirming the return.
                            </StatusMessage>
                          )}
                        </div>

                        {/* CONFIRMATION BUTTONS */}

                        <div className="flex flex-col sm:flex-row gap-3">
                          <button
                            type="button"
                            onClick={() => setConfirmReturn(false)}
                            disabled={submittingReturn}
                            className="flex-1 py-3 rounded-lg border border-gray-300 bg-white text-gray-700 font-semibold hover:bg-gray-50 transition disabled:opacity-50"
                          >
                            Cancel
                          </button>

                          <button
                            type="button"
                            onClick={handleReturn}
                            disabled={submittingReturn || !returnedCondition}
                            className="flex-1 py-3 rounded-lg bg-[#D62828] hover:bg-[#B71C1C] text-white font-semibold transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {submittingReturn ? (
                              <Loader2 size={18} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={18} />
                            )}

                            {submittingReturn
                              ? 'Processing Return...'
                              : returnedCondition === 'DAMAGED'
                                ? 'Confirm Return (Damaged)'
                                : returnedCondition === 'GOOD'
                                  ? 'Confirm Return (Good)'
                                  : 'Select Book Condition'}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="min-h-[280px] rounded-xl border border-gray-200 bg-gray-50 flex flex-col items-center justify-center text-center p-6">
                    <div className="w-16 h-16 rounded-2xl bg-red-100 text-[#D62828] flex items-center justify-center">
                      <RotateCcw size={30} />
                    </div>

                    <h3 className="font-semibold text-gray-800 mt-4">
                      No Book Selected
                    </h3>

                    <p className="text-sm text-gray-500 mt-1 max-w-sm">
                      Scan a borrowed book or use manual book copy search to retrieve its active transaction and borrower information.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* FOOTER */}

      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              isBorrow
                ? 'bg-blue-100 text-[#1746A2]'
                : 'bg-red-100 text-[#D62828]'
            }`}
          >
            <Clock3 size={19} />
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-800">
              {isBorrow ? 'Borrowing Policy' : 'Return Procedure'}
            </p>

            <p className="text-xs text-gray-500 mt-1">
              {isBorrow
                ? 'Students may borrow up to 3 active books and cannot borrow while they have overdue books. Teachers have no active-book limit. Book copies can be identified through RFID scanning or manual selection.'
                : 'Returns require an active borrowing transaction and librarian confirmation. The librarian must evaluate the returned book as GOOD or DAMAGED. Damaged copies remain unavailable for borrowing.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}