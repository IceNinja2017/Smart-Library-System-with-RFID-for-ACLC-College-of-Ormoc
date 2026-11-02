import React from 'react'
import { Search, Filter, ChevronDown, RefreshCw } from 'lucide-react'

export default function InventoryToolbar({ search, setSearch, categoryFilter, setCategoryFilter, categories, onRefresh, loading }) {
  return (
    <div className="p-5 flex flex-col sm:flex-row gap-3">
      <div className="relative flex-1">
        <Search size={19} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search title, author, or ISBN..." className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#1746A2] focus:ring-2 focus:ring-blue-100" />
      </div>
      <div className="relative sm:w-52">
        <Filter size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="w-full pl-10 pr-8 py-3 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#1746A2] bg-white appearance-none">
          {categories.map(category => <option key={category} value={category}>{category === 'All' ? 'All Categories' : category}</option>)}
        </select>
        <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
      </div>
      <button onClick={onRefresh} disabled={loading} className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50">
        <RefreshCw size={17} className={loading ? 'animate-spin' : ''} /> Refresh
      </button>
    </div>
  )
}
