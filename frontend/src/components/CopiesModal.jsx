
import React from 'react'
import {
  X,
  Copy,
  Plus,
  Package,
  BookMarked,
  Hash,
  Pencil,
  CalendarDays,
} from 'lucide-react'

export default function CopiesModal({
  book,
  submitting,
  getCopies,
  getTotalCopies,
  getAvailableCopies,
  getBorrowedCopies,
  onClose,
  onAddCopy,
  onEditCopy,
}) {
  const copies = getCopies(book)

  const formatDate = (date) => {
    if (!date) return 'Not available'

    return new Date(date).toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  const getConditionStyle = (status) => {
    switch (status) {
      case 'GOOD':
        return 'bg-green-50 text-green-700'

      case 'DAMAGED':
        return 'bg-orange-50 text-orange-700'

      case 'MISSING':
        return 'bg-red-50 text-red-700'

      default:
        return 'bg-gray-100 text-gray-600'
    }
  }

  const getAvailabilityLabel = (copy) => {
    if (copy.status === 'DAMAGED') return 'Unavailable - Damaged'
    if (copy.status === 'MISSING') return 'Unavailable - Missing'

    return copy.available ? 'Available' : 'Borrowed'
  }

  const getAvailabilityStyle = (copy) => {
    if (copy.status === 'DAMAGED') {
      return 'bg-orange-50 text-orange-700'
    }

    if (copy.status === 'MISSING') {
      return 'bg-red-50 text-red-700'
    }

    return copy.available
      ? 'bg-green-50 text-green-700'
      : 'bg-blue-50 text-blue-700'
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">

        {/* Header */}
        <div className="p-5 border-b border-gray-200 sticky top-0 bg-white z-10">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#1746A2] font-semibold mb-2">
                <Copy size={14} />
                BOOK COPY MANAGEMENT
              </div>

              <h2 className="font-bold text-lg text-gray-800">
                {book.title}
              </h2>

              <p className="text-sm text-gray-500 mt-1">
                {book.author}
              </p>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
            >
              <X size={20} />
            </button>
          </div>

          {/* Copy Statistics */}
          <div className="grid grid-cols-3 gap-3 mt-5">
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-500">
                Total Copies
              </p>
              <p className="text-xl font-bold text-gray-800 mt-1">
                {getTotalCopies(book)}
              </p>
            </div>

            <div className="bg-green-50 rounded-lg p-3">
              <p className="text-xs text-green-700">
                Available
              </p>
              <p className="text-xl font-bold text-green-700 mt-1">
                {getAvailableCopies(book)}
              </p>
            </div>

            <div className="bg-red-50 rounded-lg p-3">
              <p className="text-xs text-red-700">
                Borrowed
              </p>
              <p className="text-xl font-bold text-red-700 mt-1">
                {getBorrowedCopies(book)}
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">

          {/* Registered Copies Header */}
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-semibold text-gray-800">
                Registered Copies
              </h3>

              <p className="text-xs text-gray-500 mt-1">
                Manage individual RFID-tagged copies.
              </p>
            </div>

            <button
              onClick={onAddCopy}
              disabled={submitting}
              className="flex items-center gap-1.5 bg-[#1746A2] hover:bg-[#123780] text-white px-3 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
            >
              <Plus size={16} />
              Add Copy
            </button>
          </div>

          {/* Copies List */}
          <div className="space-y-3">
            {copies.length === 0 ? (
              <div className="text-center py-10 bg-gray-50 rounded-xl">
                <Package
                  size={35}
                  className="mx-auto text-gray-300 mb-2"
                />

                <p className="text-sm font-semibold text-gray-700">
                  No copies registered
                </p>

                <p className="text-xs text-gray-400 mt-1">
                  Add a copy and assign its RFID tag.
                </p>
              </div>
            ) : (
              copies.map((copy, index) => (
                <div
                  key={copy.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-gray-200 rounded-xl p-4 hover:border-blue-200 transition-colors"
                >
                  {/* Copy Information */}
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 shrink-0 rounded-lg bg-blue-50 flex items-center justify-center text-[#1746A2]">
                      <BookMarked size={20} />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-gray-800">
                        Copy #{index + 1}
                      </p>

                      <p className="text-xs text-gray-500 mt-1 flex items-center gap-1.5">
                        <Hash size={12} />
                        RFID: {copy.rfidTag || 'Not assigned'}
                      </p>

                      {/* Condition */}
                      <div className="mt-2">
                        <p className="text-xs text-gray-400 mb-1">
                          Condition
                        </p>

                        <span
                          className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getConditionStyle(copy.status)}`}
                        >
                          {copy.status || 'GOOD'}
                        </span>
                      </div>

                      {/* Availability */}
                      <div className="mt-2">
                        <p className="text-xs text-gray-400 mb-1">
                          Availability
                        </p>

                        <span
                          className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getAvailabilityStyle(copy)}`}
                        >
                          {getAvailabilityLabel(copy)}
                        </span>
                      </div>

                      {/* Date Added */}
                      <p className="text-xs text-gray-500 mt-3 flex items-center gap-1.5">
                        <CalendarDays size={13} />
                        Added: {formatDate(copy.createdAt)}
                      </p>
                    </div>
                  </div>

                  {/* Copy Actions */}
                  <div className="flex items-center gap-2 sm:self-center">
                    <button
                      onClick={() => onEditCopy(copy)}
                      disabled={submitting}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-[#1746A2] bg-blue-50 hover:bg-blue-100 disabled:opacity-50"
                    >
                      <Pencil size={14} />
                      Edit Copy
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end mt-5 pt-4 border-t border-gray-100">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
