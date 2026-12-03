
import { useEffect, useState } from 'react'
import { socket } from '../../lib/socket'
import {
  Radio,
  Wifi,
  WifiOff,
  ScanLine,
  BookOpen,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
} from 'lucide-react'

function RFIDScanner() {
  const [rfidConnected, setRfidConnected] = useState(null)
  const [scanning, setScanning] = useState(false)
  const [lastScan, setLastScan] = useState(null)
  const [scanHistory, setScanHistory] = useState([])

  useEffect(() => {
    const handleRFIDStatus = (status) => {
      setRfidConnected(status.connected)
    }

    const handleRFIDResult = (result) => {
      if (result.ignored) return

      setLastScan(result)
      setScanning(false)

      setScanHistory(prev => [
        {
          ...result,
          scannedAt: new Date(),
          id: `${Date.now()}-${Math.random()}`,
        },
        ...prev,
      ])
    }

    const requestRFIDStatus = () => {
      socket.emit('get-rfid-status')
    }

    // Register listeners first.
    socket.on('rfid-status', handleRFIDStatus)
    socket.on('rfid-result', handleRFIDResult)

    // If Socket.IO is already connected, request status immediately.
    if (socket.connected) {
      requestRFIDStatus()
    } else {
      // Otherwise, request status once connected.
      socket.once('connect', requestRFIDStatus)
    }

    return () => {
      socket.off('rfid-status', handleRFIDStatus)
      socket.off('rfid-result', handleRFIDResult)
      socket.off('connect', requestRFIDStatus)
    }
  }, [])

  const clearResults = () => {
    setLastScan(null)
    setScanHistory([])
    setScanning(false)
  }

  const getStatus = (type) => {
    switch (type) {
      case 'COPY_AVAILABLE':
        return {
          label: 'Available',
          color: 'text-green-600 bg-green-50 border-green-200',
          icon: CheckCircle2,
        }

      case 'COPY_BORROWED':
        return {
          label: 'Currently Borrowed',
          color: 'text-blue-600 bg-blue-50 border-blue-200',
          icon: BookOpen,
        }

      case 'BOOK_COPY_NOT_FOUND':
        return {
          label: 'Unregistered RFID',
          color: 'text-red-600 bg-red-50 border-red-200',
          icon: XCircle,
        }

      case 'COPY_DAMAGED':
      case 'COPY_MISSING':
      case 'COPY_UNAVAILABLE':
        return {
          label: type.replaceAll('_', ' '),
          color: 'text-orange-600 bg-orange-50 border-orange-200',
          icon: AlertCircle,
        }

      default:
        return {
          label: type?.replaceAll('_', ' ') || 'Unknown',
          color: 'text-gray-600 bg-gray-50 border-gray-200',
          icon: AlertCircle,
        }
    }
  }

  const currentStatus = lastScan
    ? getStatus(lastScan.type)
    : null

  const StatusIcon = currentStatus?.icon

  return (
    <div className="space-y-6">

      {/* HEADER */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          RFID Scanner Test
        </h1>

        <p className="text-sm text-gray-500 mt-1">
          Test the connection between your RFID reader and Smart Library.
        </p>
      </div>

      {/* RFID READER CONNECTION STATUS */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-xl ${
              rfidConnected === true
                ? 'bg-green-50 text-green-600'
                : 'bg-red-50 text-red-600'
            }`}>
              {rfidConnected === true
                ? <Wifi size={24} />
                : <WifiOff size={24} />
              }
            </div>

            <div>
              <p className="font-semibold text-gray-900">
                RFID Reader Connection
              </p>

              <p className={`text-sm ${
                rfidConnected === true
                  ? 'text-green-600'
                  : rfidConnected === false
                    ? 'text-red-600'
                    : 'text-gray-500'
              }`}>
                {rfidConnected === true
                  ? 'Connected'
                  : rfidConnected === false
                    ? 'Disconnected'
                    : 'Checking connection...'}
              </p>
            </div>
          </div>

          <span className={`w-3 h-3 rounded-full ${
            rfidConnected === true
              ? 'bg-green-500'
              : rfidConnected === false
                ? 'bg-red-500'
                : 'bg-gray-400 animate-pulse'
          }`} />
        </div>

        {rfidConnected === false && (
          <p className="text-xs text-gray-500 mt-4">
            RFID reader is disconnected. Check the reader's USB connection.
          </p>
        )}
      </div>

      {/* SCANNER AREA */}
      <div className="bg-white border border-gray-200 rounded-xl p-8">
        <div className="flex flex-col items-center text-center">

          <div className={`w-24 h-24 rounded-full flex items-center justify-center ${
            rfidConnected === true
              ? 'bg-blue-50 text-blue-600'
              : 'bg-gray-100 text-gray-400'
          }`}>
            <Radio size={48} />
          </div>

          <h2 className="text-lg font-semibold text-gray-900 mt-5">
            {rfidConnected === true
              ? 'RFID Reader Ready'
              : 'Waiting for RFID Reader'}
          </h2>

          <p className="text-sm text-gray-500 mt-2 max-w-md">
            {rfidConnected === true
              ? 'Place a registered book on the RFID reader to test the scan.'
              : 'Connect your RFID reader and wait for it to become available.'}
          </p>

          <div className={`mt-5 flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium ${
            rfidConnected === true
              ? 'bg-green-50 text-green-700'
              : 'bg-gray-100 text-gray-500'
          }`}>
            <span className={`w-2 h-2 rounded-full ${
              rfidConnected === true
                ? 'bg-green-500 animate-pulse'
                : 'bg-gray-400'
            }`} />

            {rfidConnected === true
              ? 'Listening for RFID scans'
              : 'Reader not connected'}
          </div>

        </div>
      </div>

      {/* LAST SCAN RESULT */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-semibold text-gray-900">
            Last Scan Result
          </h2>

          <button
            onClick={clearResults}
            className="text-sm text-gray-500 hover:text-gray-900 flex items-center gap-2"
          >
            <RefreshCw size={15} />
            Clear
          </button>
        </div>

        {!lastScan ? (
          <div className="py-10 flex flex-col items-center text-center text-gray-400">
            <ScanLine size={36} className="mb-3" />

            <p className="text-sm font-medium">
              No RFID scans yet
            </p>

            <p className="text-xs mt-1">
              Scanned book information will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">

            <div className={`flex items-center gap-2 border rounded-lg px-3 py-2 w-fit text-sm font-medium ${currentStatus.color}`}>
              <StatusIcon size={16} />
              {currentStatus.label}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500">RFID UID</p>

                <p className="font-mono font-semibold text-gray-900 mt-1 break-all">
                  {lastScan.uid || lastScan.copy?.rfidTag || 'N/A'}
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500">Book Copy ID</p>

                <p className="font-mono text-sm text-gray-900 mt-1 break-all">
                  {lastScan.copy?.id || 'Not registered'}
                </p>
              </div>

            </div>

            {lastScan.copy && (
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
                    <BookOpen size={24} />
                  </div>

                  <div>
                    <p className="font-semibold text-gray-900">
                      {lastScan.copy.book?.title || 'Untitled Book'}
                    </p>

                    <p className="text-xs text-gray-500">
                      Physical Book Copy
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-5 text-sm">
                  <div>
                    <p className="text-gray-500 text-xs">Condition</p>

                    <p className="font-medium mt-1">
                      {lastScan.copy.status}
                    </p>
                  </div>

                  <div>
                    <p className="text-gray-500 text-xs">Availability</p>

                    <p className="font-medium mt-1">
                      {lastScan.copy.available ? 'Available' : 'Unavailable'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {lastScan.transaction && (
              <div className="border border-blue-200 bg-blue-50 rounded-lg p-4">
                <p className="font-semibold text-blue-900 text-sm">
                  Active Borrowing Transaction
                </p>

                <p className="text-sm text-blue-800 mt-2">
                  Borrower: {lastScan.transaction.profile?.fullName}
                </p>

                <p className="text-sm text-blue-800">
                  Due Date: {new Date(lastScan.transaction.dueDate).toLocaleDateString()}
                </p>
              </div>
            )}

            <p className="text-xs text-gray-400">
              {lastScan.message}
            </p>

          </div>
        )}
      </div>

      {/* SCAN HISTORY */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">
            Scan History
          </h2>

          <span className="text-xs text-gray-500">
            {scanHistory.length} scans
          </span>
        </div>

        {scanHistory.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-400">
            No scan history available.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {scanHistory.map((scan) => {
              const status = getStatus(scan.type)

              return (
                <div
                  key={scan.id}
                  className="p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {scan.copy?.book?.title || scan.uid || 'Unknown RFID'}
                    </p>

                    <p className="text-xs text-gray-500 mt-1 font-mono">
                      {scan.uid || scan.copy?.rfidTag || 'N/A'}
                    </p>

                    <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                      <Clock size={12} />
                      {scan.scannedAt.toLocaleTimeString()}
                    </p>
                  </div>

                  <span className={`text-xs px-3 py-1 rounded-full whitespace-nowrap ${status.color}`}>
                    {status.label}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>

    </div>
  )
}

export default RFIDScanner