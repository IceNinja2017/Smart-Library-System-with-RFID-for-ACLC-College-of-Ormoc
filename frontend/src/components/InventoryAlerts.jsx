import React from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'

export default function InventoryAlerts({ error, success, onClearError }) {
  return (
    <>
      {error && <div className="mb-5 flex items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
        <div className="flex items-center gap-2"><AlertCircle size={18} />{error}</div>
        <button onClick={onClearError}><X size={17} /></button>
      </div>}
      {success && <div className="mb-5 flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
        <CheckCircle2 size={18} />{success}
      </div>}
    </>
  )
}
