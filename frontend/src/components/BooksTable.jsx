import React from 'react'
import { BookOpen, Loader2, Tag, Copy, Pencil, Archive, RotateCcw } from 'lucide-react'

export default function BooksTable({ books, loading, search, activeTab, getTotalCopies, getAvailableCopies, onOpenCopies, onEditBook, onArchive, onRestore }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead><tr className="bg-gray-50 border-y border-gray-200 text-xs uppercase tracking-wider text-gray-500">
          <th className="px-5 py-4 font-semibold">Book Information</th><th className="px-5 py-4 font-semibold">ISBN</th><th className="px-5 py-4 font-semibold">Category</th><th className="px-5 py-4 font-semibold">Copies</th><th className="px-5 py-4 font-semibold">Availability</th><th className="px-5 py-4 font-semibold text-right">Actions</th>
        </tr></thead>
        <tbody className="divide-y divide-gray-100">
          {loading ? <tr><td colSpan="6" className="py-16 text-center"><Loader2 className="animate-spin mx-auto text-[#1746A2] mb-3" size={28} /><p className="text-sm text-gray-500">Loading inventory...</p></td></tr>
          : books.length === 0 ? <tr><td colSpan="6" className="py-16 text-center"><div className="flex flex-col items-center"><BookOpen size={38} className="text-gray-300 mb-3" /><p className="font-semibold text-gray-700">No books found</p><p className="text-sm text-gray-400 mt-1">{search ? 'Try adjusting your search or filters.' : activeTab === 'archived' ? 'There are no archived books.' : 'Add your first book to the inventory.'}</p></div></td></tr>
          : books.map(book => {
            const total = getTotalCopies(book)
            const available = getAvailableCopies(book)
            return <tr key={book.id} className="hover:bg-blue-50/30 transition-colors">
              <td className="px-5 py-4 min-w-[260px]"><div className="flex items-center gap-3">
                <div className="w-12 h-14 shrink-0 bg-blue-50 rounded-md overflow-hidden flex items-center justify-center">{book.imageUrl ? <img src={book.imageUrl} alt={book.title} className="w-full h-full object-cover" /> : <BookOpen className="text-[#1746A2]" size={23} />}</div>
                <div className="min-w-0"><p className="font-semibold text-gray-800 text-sm line-clamp-2">{book.title}</p><p className="text-xs text-gray-500 mt-1">{book.author}</p>{book.shelfNumber && <p className="text-xs text-[#1746A2] mt-1 flex items-center gap-1"><Tag size={11} />Shelf: {book.shelfNumber}</p>}</div>
              </div></td>
              <td className="px-5 py-4 text-sm text-gray-600 whitespace-nowrap">{book.isbn || <span className="text-gray-400">Not provided</span>}</td>
              <td className="px-5 py-4"><span className="inline-flex px-2.5 py-1 rounded-full bg-blue-50 text-[#1746A2] text-xs font-medium">{book.category || 'General'}</span></td>
              <td className="px-5 py-4"><button onClick={() => onOpenCopies(book)} className="flex items-center gap-1.5 text-sm font-semibold text-[#1746A2] hover:underline"><Copy size={14} />{total} {total === 1 ? 'copy' : 'copies'}</button></td>
              <td className="px-5 py-4">{total === 0 ? <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">No Copies</span> : available === null ? <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">View Copies</span> : available === 0 ? <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-50 text-red-700">All Borrowed</span> : <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-green-50 text-green-700">{available} Available</span>}</td>
              <td className="px-5 py-4"><div className="flex items-center justify-end gap-2">{activeTab === 'active' ? <>
                <button onClick={() => onEditBook(book)} title="Edit book information" className="p-2 rounded-lg text-[#1746A2] hover:bg-blue-50"><Pencil size={17} /></button>
                <button onClick={() => onOpenCopies(book)} title="Manage copies" className="p-2 rounded-lg text-gray-600 hover:bg-gray-100"><Copy size={17} /></button>
                <button onClick={() => onArchive(book)} title="Archive book" className="p-2 rounded-lg text-[#D62828] hover:bg-red-50"><Archive size={17} /></button>
              </> : <button onClick={() => onRestore(book)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-green-700 bg-green-50 hover:bg-green-100"><RotateCcw size={15} />Restore</button>}</div></td>
            </tr>
          })}
        </tbody>
      </table>
    </div>
  )
}
