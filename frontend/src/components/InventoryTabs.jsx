import React from 'react'
import { BookOpen, Archive } from 'lucide-react'

export default function InventoryTabs({ activeTab, setActiveTab, activeCount, archivedCount }) {
  return (
    <div className="border-b border-gray-200 px-5 pt-4">
      <div className="flex gap-6">
        <button onClick={() => setActiveTab('active')} className={`flex items-center gap-2 pb-4 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'active' ? 'text-[#1746A2] border-[#1746A2]' : 'text-gray-500 border-transparent hover:text-gray-700'}`}>
          <BookOpen size={17} /> Active Books
          <span className="bg-blue-50 text-[#1746A2] px-2 py-0.5 rounded-full text-xs">{activeCount}</span>
        </button>
        <button onClick={() => setActiveTab('archived')} className={`flex items-center gap-2 pb-4 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'archived' ? 'text-[#D62828] border-[#D62828]' : 'text-gray-500 border-transparent hover:text-gray-700'}`}>
          <Archive size={17} /> Archived Books
          <span className="bg-red-50 text-[#D62828] px-2 py-0.5 rounded-full text-xs">{archivedCount}</span>
        </button>
      </div>
    </div>
  )
}
