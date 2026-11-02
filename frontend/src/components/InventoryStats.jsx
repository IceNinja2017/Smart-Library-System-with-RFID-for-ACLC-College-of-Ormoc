import React from 'react'
import { BookOpen, Copy, CheckCircle2, Package } from 'lucide-react'
import StatCard from './AdminStatCard'

export default function InventoryStats({ bookCount, totalCopies, availableCopies, borrowedCopies }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-7">
      <StatCard icon={BookOpen} label="Active Book Titles" value={bookCount} color="bg-blue-50 text-[#1746A2]" />
      <StatCard icon={Copy} label="Total Book Copies" value={totalCopies} color="bg-indigo-50 text-indigo-700" />
      <StatCard icon={CheckCircle2} label="Available Copies" value={availableCopies} color="bg-green-50 text-green-700" />
      <StatCard icon={Package} label="Borrowed Copies" value={borrowedCopies} color="bg-red-50 text-[#D62828]" />
    </div>
  )
}
