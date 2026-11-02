import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function InventoryPagination({ currentPage, totalPages, totalItems, itemsPerPage, setCurrentPage }) {
  if (!totalItems) return null
  return (
    <div className="px-5 py-4 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-3">
      <p className="text-sm text-gray-500">Showing <span className="font-semibold text-gray-700">{(currentPage - 1) * itemsPerPage + 1}</span>{' - '}<span className="font-semibold text-gray-700">{Math.min(currentPage * itemsPerPage, totalItems)}</span>{' of '}<span className="font-semibold text-gray-700">{totalItems}</span> books</p>
      <div className="flex items-center gap-2">
        <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40"><ChevronLeft size={17} /></button>
        <span className="text-sm text-gray-600 px-2">Page {currentPage} of {totalPages}</span>
        <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40"><ChevronRight size={17} /></button>
      </div>
    </div>
  )
}
