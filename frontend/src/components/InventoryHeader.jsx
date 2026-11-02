import React from 'react'
import { Plus } from 'lucide-react'

export default function InventoryHeader({ activeTab, onAddBook }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-7">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Books Inventory</h1>
        <p className="text-sm text-gray-500 mt-1">Manage library books, copies, and RFID registrations.</p>
      </div>
      {activeTab === 'active' && (
        <button onClick={onAddBook} className="flex items-center justify-center gap-2 bg-[#1746A2] hover:bg-[#123780] text-white px-5 py-3 rounded-lg font-medium text-sm transition-colors shadow-sm">
          <Plus size={19} /> Add New Book
        </button>
      )}
    </div>
  )
}
