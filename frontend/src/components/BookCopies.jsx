
import { BookOpen, Radio } from 'lucide-react'

const BookCopies = ({ copies = [], imageUrl }) => {
  if (copies.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white px-5 py-12 text-center">
        <BookOpen className="mx-auto mb-3 h-10 w-10 text-gray-300" />

        <h3 className="font-semibold text-gray-700">
          No Physical Copies
        </h3>

        <p className="mt-1 text-sm text-gray-500">
          There are currently no physical copies registered for this book.
        </p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {copies.map((copy) => {
        const hasRfid = Boolean(copy.rfidTag?.trim())

        const isUnavailable =
          copy.status === 'MISSING' || copy.status === 'DAMAGED'

        const isBorrowed = !isUnavailable && !copy.available

        const statusLabel = isUnavailable
          ? copy.status === 'MISSING'
            ? 'Missing'
            : 'Damaged'
          : isBorrowed
            ? 'Borrowed'
            : 'Available'

        const statusStyle = isUnavailable
          ? 'bg-gray-600'
          : isBorrowed
            ? 'bg-red-600'
            : 'bg-green-600'

        return (
          <div
            key={copy.id}
            className={`group relative aspect-[2/3] max-w-[280px] overflow-hidden rounded-xl border shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl ${
              isUnavailable
                ? 'border-gray-300 bg-gray-300'
                : 'border-gray-200 bg-gradient-to-br from-[#1746A2] to-[#123780]'
            }`}
          >
            {/* Book Cover */}
            {imageUrl ? (
              <img
                src={imageUrl}
                alt=""
                className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${
                  isUnavailable ? 'grayscale opacity-60' : ''
                }`}
              />
            ) : (
              <div
                className={`absolute inset-0 flex items-center justify-center ${
                  isUnavailable ? 'text-gray-500' : 'text-white/20'
                }`}
              >
                <BookOpen size={70} strokeWidth={1} />
              </div>
            )}

            {/* Gradient Overlay */}
            <div
              className={`absolute inset-0 ${
                isUnavailable
                  ? 'bg-gradient-to-t from-gray-900/90 via-gray-700/30 to-gray-500/20'
                  : 'bg-gradient-to-t from-black/90 via-black/20 to-black/10'
              }`}
            />

            {/* Copy Information */}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-3">
              <span
                className={`w-fit rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm ${statusStyle}`}
              >
                {statusLabel}
              </span>

              {/* RFID Indicator with Custom Tooltip */}
              {hasRfid && (
                <div className="group/rfid relative">
                  <span
                    aria-label={`RFID: ${copy.rfidTag}`}
                    className="flex h-8 w-8 cursor-help items-center justify-center rounded-lg border border-white/30 bg-white/20 text-white backdrop-blur-sm transition hover:bg-white/30"
                  >
                    <Radio size={18} />
                  </span>

                  {/* Custom Tooltip */}
                  <div className="pointer-events-none absolute bottom-full right-0 z-50 mb-2 w-max max-w-[220px] translate-y-1 rounded-lg border border-white/10 bg-[#123780] px-3 py-2 text-xs font-medium text-white opacity-0 shadow-xl transition-all duration-200 group-hover/rfid:translate-y-0 group-hover/rfid:opacity-100">
                    <span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-white/60">
                      RFID Tag
                    </span>

                    <span className="break-all">
                      {copy.rfidTag}
                    </span>

                    {/* Tooltip Arrow */}
                    <span className="absolute -bottom-1 right-3 h-2 w-2 rotate-45 bg-[#123780]" />
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default BookCopies