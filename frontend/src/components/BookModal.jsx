
import React, { useEffect, useState } from 'react'
import {
  X,
  Loader2,
  UploadCloud,
  Image as ImageIcon,
  Plus,
  Trash2,
  BookCopy,
} from 'lucide-react'

export default function BookModal({
  selectedBook,
  bookForm,
  setBookForm,
  imageFile,
  setImageFile,
  submitting,
  onClose,
  onSubmit,

  // Physical copies (Add Book only)
  bookCopies = [],
  onAddBookCopy,
  onRemoveBookCopy,
  onUpdateBookCopy,
}) {
  const [previewUrl, setPreviewUrl] = useState(
    bookForm.imageUrl || ''
  )

  // -----------------------------------------
  // IMAGE PREVIEW
  // -----------------------------------------

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl(bookForm.imageUrl || '')
      return
    }

    const objectUrl = URL.createObjectURL(imageFile)

    setPreviewUrl(objectUrl)

    return () => {
      URL.revokeObjectURL(objectUrl)
    }
  }, [imageFile, bookForm.imageUrl])

  // -----------------------------------------
  // FORM FIELD
  // -----------------------------------------

  const field = (
    name,
    label,
    placeholder,
    type = 'text'
  ) => (
    <div>
      <label className="block text-sm font-semibold text-gray-700 mb-1.5">
        {label}
      </label>

      <input
        required={name === 'title' || name === 'author'}
        type={type}
        value={bookForm[name] || ''}
        onChange={(e) =>
          setBookForm({
            ...bookForm,
            [name]: e.target.value,
          })
        }
        placeholder={placeholder}
        disabled={submitting}
        className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#1746A2] disabled:bg-gray-100"
      />
    </div>
  )

  // -----------------------------------------
  // IMAGE SELECTION
  // -----------------------------------------

  const handleImageChange = (e) => {
    const file = e.target.files?.[0]

    if (!file) return

    if (!file.type.startsWith('image/')) {
      window.alert('Please select a valid image file.')
      e.target.value = ''
      return
    }

    if (file.size > 20 * 1024 * 1024) {
      window.alert(
        'Please select an image that is 20 MB or smaller. It will be compressed to under 50 KB before upload.'
      )

      e.target.value = ''
      return
    }

    setImageFile(file)
  }

  const removeSelectedImage = () => {
    setImageFile(null)
    setPreviewUrl(bookForm.imageUrl || '')
  }

  // -----------------------------------------
  // RENDER
  // -----------------------------------------

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">

      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">

        {/* HEADER */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200 sticky top-0 bg-white z-10">

          <div>
            <h2 className="font-bold text-lg text-gray-800">
              {selectedBook
                ? 'Edit Book Information'
                : 'Add New Book'}
            </h2>

            <p className="text-xs text-gray-500 mt-1">
              Enter the book's bibliographic information.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 disabled:opacity-50"
          >
            <X size={20} />
          </button>

        </div>

        {/* FORM */}
        <form
          onSubmit={onSubmit}
          className="p-5 space-y-4"
        >

          {/* BOOK TITLE */}
          {field(
            'title',
            <>
              Book Title <span className="text-red-500">*</span>
            </>,
            'Enter book title'
          )}

          {/* AUTHOR */}
          {field(
            'author',
            <>
              Author <span className="text-red-500">*</span>
            </>,
            'Enter author name'
          )}

          {/* ISBN AND CATEGORY */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            {field(
              'isbn',
              'ISBN',
              'Enter ISBN'
            )}

            {field(
              'category',
              'Category',
              'e.g. Science'
            )}

          </div>

          {/* SHELF NUMBER */}
          {field(
            'shelfNumber',
            'Shelf Number',
            'e.g. SHELF-A01'
          )}

          {/* --------------------------------- */}
          {/* PHYSICAL BOOK COPIES - ADD ONLY */}
          {/* --------------------------------- */}

          {!selectedBook && (
            <div className="border border-gray-200 rounded-xl p-4 space-y-4">

              <div className="flex items-start justify-between gap-3">

                <div>
                  <div className="flex items-center gap-2">
                    <BookCopy
                      size={19}
                      className="text-[#1746A2]"
                    />

                    <h3 className="font-semibold text-gray-800">
                      Physical Book Copies
                    </h3>

                    <span className="text-red-500">*</span>
                  </div>

                  <p className="text-xs text-gray-500 mt-1">
                    Add at least one physical copy before saving this book.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onAddBookCopy}
                  disabled={submitting}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1746A2] hover:bg-[#123780] text-white text-xs font-semibold disabled:opacity-50 shrink-0"
                >
                  <Plus size={15} />
                  Add Copy
                </button>

              </div>

              {bookCopies.length === 0 ? (
                <div className="border-2 border-dashed border-gray-200 rounded-lg p-5 text-center">

                  <BookCopy
                    size={28}
                    className="mx-auto text-gray-400 mb-2"
                  />

                  <p className="text-sm font-medium text-gray-600">
                    No physical copies added yet.
                  </p>

                  <p className="text-xs text-red-500 mt-1">
                    At least one copy is required.
                  </p>

                </div>
              ) : (
                <div className="space-y-3">

                  {bookCopies.map((copy, index) => (
                    <div
                      key={index}
                      className="p-3 bg-gray-50 border border-gray-200 rounded-lg space-y-3"
                    >

                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-gray-700">
                          Physical Copy {index + 1}
                        </label>

                        <button
                          type="button"
                          onClick={() => onRemoveBookCopy(index)}
                          disabled={submitting}
                          title="Remove copy"
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>

                      {/* RFID TAG */}
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          RFID Tag
                          <span className="text-gray-400 font-normal ml-1">
                            (Optional)
                          </span>
                        </label>

                        <input
                          type="text"
                          value={copy.rfidTag || ''}
                          onChange={(e) =>
                            onUpdateBookCopy(index, {
                              rfidTag: e.target.value,
                            })
                          }
                          placeholder="Enter RFID tag (optional)"
                          disabled={submitting}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#1746A2] disabled:bg-gray-100"
                        />

                        <p className="text-[11px] text-gray-400 mt-1">
                          Leave blank if this copy has no RFID tag yet.
                        </p>
                      </div>

                      {/* CONDITION STATUS */}
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Condition Status
                        </label>

                        <select
                          value={copy.status || 'GOOD'}
                          onChange={(e) =>
                            onUpdateBookCopy(index, {
                              status: e.target.value,
                            })
                          }
                          disabled={submitting}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#1746A2] disabled:bg-gray-100"
                        >
                          <option value="GOOD">Good</option>
                          <option value="DAMAGED">Damaged</option>
                          <option value="MISSING">Missing</option>
                        </select>

                        <p className="text-[11px] text-gray-400 mt-1">
                          Damaged or missing copies will be registered as unavailable.
                        </p>
                      </div>

                    </div>
                  ))}

                </div>
              )}

              {/* TOTAL COPIES */}
              <div className="flex items-center justify-between border-t border-gray-100 pt-3">

                <span className="text-sm text-gray-600">
                  Total physical copies
                </span>

                <span className="text-sm font-bold text-[#1746A2]">
                  {bookCopies.length}
                </span>

              </div>

            </div>
          )}

          {/* --------------------------------- */}
          {/* BOOK COVER UPLOAD */}
          {/* --------------------------------- */}

          <div>

            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Book Cover Image
            </label>

            <label className="flex flex-col items-center justify-center w-full min-h-36 px-4 py-6 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-[#1746A2] hover:bg-blue-50/40 transition">

              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Book cover preview"
                  className="max-h-48 max-w-full object-contain rounded-lg mb-3"
                />
              ) : (
                <ImageIcon
                  size={34}
                  className="text-gray-400 mb-2"
                />
              )}

              <span className="flex items-center gap-2 text-sm font-semibold text-[#1746A2]">
                <UploadCloud size={17} />

                {imageFile
                  ? 'Choose a different image'
                  : 'Upload book cover'}
              </span>

              <span className="text-xs text-gray-500 mt-1">
                PNG, JPG, WEBP — automatically compressed to under 50 KB
              </span>

              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleImageChange}
                disabled={submitting}
                className="hidden"
              />

            </label>

            {/* SELECTED IMAGE DETAILS */}
            {imageFile && (
              <div className="flex items-center justify-between mt-2 text-xs text-gray-600">

                <span className="truncate pr-3">
                  {imageFile.name}
                </span>

                <button
                  type="button"
                  onClick={removeSelectedImage}
                  disabled={submitting}
                  className="text-red-600 hover:underline shrink-0"
                >
                  Remove selection
                </button>

              </div>
            )}

            {/* EXISTING IMAGE MESSAGE */}
            {!imageFile && bookForm.imageUrl && (
              <p className="text-xs text-gray-500 mt-2">
                Current cover will be kept unless you upload a replacement.
              </p>
            )}

          </div>

          {/* SYNOPSIS */}
          <div>

            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Synopsis
            </label>

            <textarea
              rows={4}
              value={bookForm.synopsis || ''}
              onChange={(e) =>
                setBookForm({
                  ...bookForm,
                  synopsis: e.target.value,
                })
              }
              placeholder="Enter a brief description of the book..."
              disabled={submitting}
              className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#1746A2] resize-none disabled:bg-gray-100"
            />

          </div>

          {/* --------------------------------- */}
          {/* BUTTONS */}
          {/* --------------------------------- */}

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t border-gray-100">

            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 disabled:opacity-60"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                submitting ||
                (!selectedBook && bookCopies.length === 0)
              }
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1746A2] hover:bg-[#123780] text-white text-sm font-semibold disabled:opacity-60"
            >

              {submitting && (
                <Loader2
                  size={16}
                  className="animate-spin"
                />
              )}

              {selectedBook
                ? 'Save Changes'
                : 'Add Book'}

            </button>

          </div>

        </form>

      </div>
    </div>
  )
}