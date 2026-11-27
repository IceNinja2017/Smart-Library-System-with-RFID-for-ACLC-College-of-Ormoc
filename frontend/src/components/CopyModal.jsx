
import React from 'react'
import { X, Loader2 } from 'lucide-react'

export default function CopyModal({
  book,
  selectedCopy,
  copyRfid,
  setCopyRfid,
  copyStatus,
  setCopyStatus,
  submitting,
  onClose,
  onSubmit,
  onCancel,
}) {
  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">

        {/* HEADER */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200">
          <div>
            <h2 className="font-bold text-lg text-gray-800">
              {selectedCopy ? 'Edit Book Copy' : 'Add Book Copy'}
            </h2>

            <p className="text-xs text-gray-500 mt-1">
              {selectedCopy
                ? 'Update the RFID tag or condition of this copy.'
                : 'Register another physical copy of this book.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </div>

        {/* FORM */}
        <form onSubmit={onSubmit} className="p-5">

          {/* BOOK INFORMATION */}
          <div className="mb-5 bg-blue-50 rounded-lg p-3">
            <p className="text-xs text-blue-700 font-medium">
              Book
            </p>

            <p className="text-sm text-[#1746A2] font-semibold mt-1">
              {book.title}
            </p>
          </div>

          {/* RFID TAG */}
          <div className="mb-5">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              RFID Tag
              <span className="text-gray-400 font-normal ml-1">
                (Optional)
              </span>
            </label>

            <input
              type="text"
              value={copyRfid}
              onChange={(e) => setCopyRfid(e.target.value)}
              placeholder="Scan or enter RFID tag"
              autoFocus
              disabled={submitting}
              className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#1746A2] focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
            />

            <p className="text-xs text-gray-400 mt-2">
              You can register this physical copy without an RFID tag.
              If you enter one, make sure it is unique within the library.
            </p>
          </div>

          {/* CONDITION STATUS */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Condition Status
            </label>

            <select
              value={copyStatus}
              onChange={(e) => setCopyStatus(e.target.value)}
              disabled={submitting}
              className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#1746A2] focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
            >
              <option value="GOOD">Good</option>
              <option value="DAMAGED">Damaged</option>
              <option value="MISSING">Missing</option>
            </select>

            <p className="text-xs text-gray-400 mt-2">
              Copies marked as damaged or missing will automatically be
              unavailable for borrowing.
            </p>
          </div>

          {/* BUTTONS */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-7">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 disabled:opacity-60"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1746A2] hover:bg-[#123780] text-white text-sm font-semibold disabled:opacity-60"
            >
              {submitting && (
                <Loader2 size={16} className="animate-spin" />
              )}

              {selectedCopy ? 'Save Changes' : 'Register Copy'}
            </button>
          </div>

        </form>
      </div>
    </div>
  )
}