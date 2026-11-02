import React from 'react'

export default function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500 font-medium">{label}</p>
          <h3 className="text-2xl font-bold text-gray-800 mt-2">
            {value == null ? '—' : value.toLocaleString()}
          </h3>
        </div>
        <div className={`p-3 rounded-xl ${color}`}><Icon size={23} /></div>
      </div>
    </div>
  )
}
