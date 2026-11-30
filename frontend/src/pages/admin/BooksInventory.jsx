
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import InventoryHeader from '../../components/InventoryHeader'
import InventoryAlerts from '../../components/InventoryAlerts'
import InventoryStats from '../../components/InventoryStats'
import InventoryTabs from '../../components/InventoryTabs'
import InventoryToolbar from '../../components/InventoryToolbar'
import BooksTable from '../../components/BooksTable'
import InventoryPagination from '../../components/InventoryPagination'
import BookModal from '../../components/BookModal'
import CopiesModal from '../../components/CopiesModal'
import CopyModal from '../../components/CopyModal'

const API_URL = import.meta.env.VITE_API_URL
const BOOK_COVERS_BUCKET = 'book-covers'

const emptyBook = {
  title: '',
  author: '',
  isbn: '',
  synopsis: '',
  category: 'General',
  shelfNumber: '',
  imageUrl: '',
}

// -----------------------------------------
// IMAGE COMPRESSION
// -----------------------------------------

async function compressBookCover(file, maxBytes = 48 * 1024) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file.')
  }

  let imageBitmap

  try {
    imageBitmap = await createImageBitmap(file)
  } catch {
    throw new Error('The selected image could not be opened. Try another image.')
  }

  try {
    let width = imageBitmap.width
    let height = imageBitmap.height

    const maxDimension = 900

    if (width > maxDimension || height > maxDimension) {
      const scale = maxDimension / Math.max(width, height)
      width = Math.round(width * scale)
      height = Math.round(height * scale)
    }

    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')

    if (!context) {
      throw new Error('Your browser could not prepare the cover image.')
    }

    const encodeImage = (newWidth, newHeight, quality) => {
      canvas.width = newWidth
      canvas.height = newHeight

      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, newWidth, newHeight)

      context.drawImage(
        imageBitmap,
        0,
        0,
        newWidth,
        newHeight
      )

      return new Promise((resolve) => {
        canvas.toBlob(resolve, 'image/jpeg', quality)
      })
    }

    let blob = null
    let quality = 0.78

    for (let attempt = 0; attempt < 30; attempt += 1) {
      blob = await encodeImage(width, height, quality)

      if (blob && blob.size <= maxBytes) {
        break
      }

      if (quality > 0.38) {
        quality = Math.max(0.38, quality - 0.08)
      } else {
        width = Math.max(80, Math.round(width * 0.80))
        height = Math.max(80, Math.round(height * 0.80))
        quality = 0.68
      }
    }

    if (!blob) {
      throw new Error('The browser could not compress this image.')
    }

    if (blob.size > maxBytes) {
      throw new Error(
        `The image is still ${(blob.size / 1024).toFixed(1)} KB after compression. Please select a simpler image.`
      )
    }

    return new File(
      [blob],
      `${file.name.replace(/\.[^.]+$/, '') || 'book-cover'}.jpg`,
      {
        type: 'image/jpeg',
        lastModified: Date.now(),
      }
    )
  } finally {
    imageBitmap.close?.()
  }
}

// -----------------------------------------
// API REQUEST
// -----------------------------------------

async function apiRequest(endpoint, options = {}) {
  if (!API_URL) {
    throw new Error(
      'VITE_API_URL is missing. Check your frontend .env file and restart your development server.'
    )
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()

  if (sessionError) {
    throw new Error(sessionError.message)
  }

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  }

  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  })

  const responseText = await response.text()

  let data = {}

  try {
    data = responseText ? JSON.parse(responseText) : {}
  } catch {
    data = { message: responseText }
  }

  if (!response.ok) {
    throw new Error(
      data.message ||
      data.error ||
      `Request failed with status ${response.status}.`
    )
  }

  return data
}

// -----------------------------------------
// BOOKS INVENTORY COMPONENT
// -----------------------------------------

function BooksInventory() {
  const [books, setBooks] = useState([])
  const [archivedBooks, setArchivedBooks] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [activeTab, setActiveTab] = useState('active')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [currentPage, setCurrentPage] = useState(1)

  const [modal, setModal] = useState(null)
  const [selectedBook, setSelectedBook] = useState(null)
  const [selectedCopy, setSelectedCopy] = useState(null)

  const [bookForm, setBookForm] = useState(emptyBook)
  const [bookImageFile, setBookImageFile] = useState(null)

  // Physical copies are used only when adding a new book.
  const [bookCopies, setBookCopies] = useState([])

  const [copyRfid, setCopyRfid] = useState('')
  const [copyStatus, setCopyStatus] = useState('GOOD')
  const [submitting, setSubmitting] = useState(false)

  const ITEMS_PER_PAGE = 8

  // -----------------------------------------
  // FETCH BOOKS
  // -----------------------------------------

  const fetchBooks = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [activeData, archivedData] = await Promise.all([
        apiRequest('/books'),
        apiRequest('/books/archived'),
      ])

      setBooks(
        Array.isArray(activeData)
          ? activeData
          : activeData.books || activeData.data || []
      )

      setArchivedBooks(
        Array.isArray(archivedData)
          ? archivedData
          : archivedData.books || archivedData.data || []
      )
    } catch (err) {
      setError(err.message || 'Failed to load books.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchBooks()
  }, [fetchBooks])

  // -----------------------------------------
  // HELPERS
  // -----------------------------------------

  const showSuccess = (message) => {
    setSuccess(message)
    setError('')

    setTimeout(() => setSuccess(''), 3500)
  }

  const closeModal = () => {
    if (submitting) return

    setModal(null)
    setSelectedBook(null)
    setSelectedCopy(null)
    setBookForm(emptyBook)
    setBookImageFile(null)
    setBookCopies([])
    setCopyRfid('')
    setCopyStatus('GOOD')
  }

  const getCopies = (book) =>
    Array.isArray(book?.copies) ? book.copies : []

  const getTotalCopies = (book) => {
    if (Number.isFinite(book?._count?.copies)) {
      return book._count.copies
    }

    return getCopies(book).length
  }

  const getAvailableCopies = (book) => {
    if (Array.isArray(book?.copies)) {
      return book.copies.filter((copy) => copy.available).length
    }

    if (Number.isFinite(book?._count?.availableCopies)) {
      return book._count.availableCopies
    }

    return null
  }

  const getBorrowedCopies = (book) => {
    if (Array.isArray(book?.copies)) {
      return book.copies.filter((copy) => !copy.available).length
    }

    if (Number.isFinite(book?._count?.borrowedCopies)) {
      return book._count.borrowedCopies
    }

    const available = getAvailableCopies(book)

    return available === null
      ? null
      : getTotalCopies(book) - available
  }

  // -----------------------------------------
  // NEW BOOK PHYSICAL COPY FUNCTIONS
  // -----------------------------------------

  const addBookCopy = () => {
    setBookCopies((previous) => [
      ...previous,
      { rfidTag: '' },
    ])
  }

  const removeBookCopy = (index) => {
    setBookCopies((previous) =>
      previous.filter((_, i) => i !== index)
    )
  }

  const updateBookCopy = (index, value) => {
    setBookCopies((previous) =>
      previous.map((copy, i) =>
        i === index
          ? { ...copy, rfidTag: value }
          : copy
      )
    )
  }

  // -----------------------------------------
  // CATEGORIES AND SEARCH
  // -----------------------------------------

  const categories = useMemo(() => {
    const allBooks = [...books, ...archivedBooks]

    return [
      'All',
      ...new Set(
        allBooks.map((book) => book.category || 'General')
      ),
    ]
  }, [books, archivedBooks])

  const displayedBooks = useMemo(() => {
    const source = activeTab === 'active'
      ? books
      : archivedBooks

    return source.filter((book) => {
      const query = search.toLowerCase().trim()

      const matchesSearch =
        !query ||
        book.title?.toLowerCase().includes(query) ||
        book.author?.toLowerCase().includes(query) ||
        book.isbn?.toLowerCase().includes(query) ||
        book.copies?.some((copy) =>
          copy.rfidTag?.toLowerCase().includes(query)
        )

      const matchesCategory =
        categoryFilter === 'All' ||
        (book.category || 'General') === categoryFilter

      return matchesSearch && matchesCategory
    })
  }, [
    books,
    archivedBooks,
    activeTab,
    search,
    categoryFilter,
  ])

  const totalPages = Math.max(
    1,
    Math.ceil(displayedBooks.length / ITEMS_PER_PAGE)
  )

  const paginatedBooks = displayedBooks.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  useEffect(() => {
    setCurrentPage(1)
  }, [search, categoryFilter, activeTab])

  // -----------------------------------------
  // INVENTORY STATISTICS
  // -----------------------------------------

  const totalCopies = books.reduce(
    (total, book) => total + getTotalCopies(book),
    0
  )

  const availabilityCountsKnown = books.every(
    (book) => getAvailableCopies(book) !== null
  )

  const availableCopies = availabilityCountsKnown
    ? books.reduce(
        (total, book) => total + getAvailableCopies(book),
        0
      )
    : null

  const borrowedCopies = availabilityCountsKnown
    ? books.reduce(
        (total, book) => total + getBorrowedCopies(book),
        0
      )
    : null

  // -----------------------------------------
  // BOOK FORM
  // -----------------------------------------

  const openAddBook = () => {
    setBookForm(emptyBook)
    setBookImageFile(null)
    setBookCopies([])
    setSelectedBook(null)
    setSelectedCopy(null)
    setModal('book')
  }

  const openEditBook = (book) => {
    setSelectedBook(book)
    setBookImageFile(null)

    // Do not modify or submit physical copies when editing.
    setBookCopies([])

    setBookForm({
      title: book.title || '',
      author: book.author || '',
      isbn: book.isbn || '',
      synopsis: book.synopsis || '',
      category: book.category || 'General',
      shelfNumber: book.shelfNumber || '',
      imageUrl: book.imageUrl || '',
    })

    setModal('book')
  }

  // -----------------------------------------
  // ADD / UPDATE BOOK
  // -----------------------------------------

  const handleBookSubmit = async (e) => {
    e.preventDefault()

    setError('')
    setSuccess('')

    const isEditing = Boolean(selectedBook)

    if (!bookForm.title.trim() || !bookForm.author.trim()) {
      setError('Book title and author are required.')
      return
    }

    // Physical copies are required ONLY when adding a new book.
    // This check happens before image compression or upload.
    if (!isEditing && bookCopies.length === 0) {
      setError('Please add at least one physical book copy before uploading the cover.')
      return
    }

    // Prepare copies for the backend.
    // Empty RFID fields are converted to null.
    const copiesPayload = bookCopies.map((copy) => ({
      rfidTag: copy.rfidTag.trim() || null,
    }))

    // Check for duplicate RFID tags before uploading.
    const rfidTags = copiesPayload
      .map((copy) => copy.rfidTag)
      .filter(Boolean)

    const normalizedRfidTags = rfidTags.map((tag) =>
      tag.toLowerCase()
    )

    if (
      new Set(normalizedRfidTags).size !==
      normalizedRfidTags.length
    ) {
      setError('Each physical copy must have a unique RFID tag.')
      return
    }

    setSubmitting(true)

    let uploadedFilePath = null

    try {
      let imageUrl = bookForm.imageUrl.trim() || null

      // -----------------------------------------
      // COMPRESS AND UPLOAD IMAGE
      // -----------------------------------------

      if (bookImageFile) {
        setError('Compressing book cover...')

        const compressedFile = await compressBookCover(
          bookImageFile,
          48 * 1024
        )

        console.log(
          'Original image size:',
          (bookImageFile.size / 1024).toFixed(2),
          'KB'
        )

        console.log(
          'Compressed image size:',
          (compressedFile.size / 1024).toFixed(2),
          'KB'
        )

        if (compressedFile.size > 50 * 1024) {
          throw new Error(
            'Compressed image exceeds the 50 KB Supabase limit.'
          )
        }

        setError('Uploading book cover to Supabase...')

        uploadedFilePath = `books/${crypto.randomUUID()}.jpg`

        const {
          error: uploadError,
        } = await supabase.storage
          .from(BOOK_COVERS_BUCKET)
          .upload(uploadedFilePath, compressedFile, {
            cacheControl: '3600',
            contentType: 'image/jpeg',
            upsert: false,
          })

        if (uploadError) {
          throw new Error(
            `Supabase upload failed: ${uploadError.message}`
          )
        }

        const {
          data: publicUrlData,
        } = supabase.storage
          .from(BOOK_COVERS_BUCKET)
          .getPublicUrl(uploadedFilePath)

        imageUrl = publicUrlData?.publicUrl

        if (!imageUrl) {
          throw new Error(
            'Image uploaded, but Supabase did not return a public URL. Check whether the bucket is public.'
          )
        }
      }

      // -----------------------------------------
      // PREPARE BOOK PAYLOAD
      // -----------------------------------------

      setError('Saving book information...')

      const bookPayload = {
        title: bookForm.title.trim(),
        author: bookForm.author.trim(),
        isbn: bookForm.isbn.trim() || null,
        synopsis: bookForm.synopsis.trim() || null,
        category: bookForm.category.trim() || 'General',
        shelfNumber: bookForm.shelfNumber.trim() || null,
        imageUrl,
      }

      // Include copies ONLY when adding a new book.
      // Editing a book will not create or replace its copies.
      if (!isEditing) {
        bookPayload.copies = copiesPayload
      }

      // -----------------------------------------
      // SAVE BOOK THROUGH YOUR EXISTING API
      // -----------------------------------------

      try {
        await apiRequest(
          isEditing
            ? `/books/${selectedBook.id}`
            : '/books',
          {
            method: isEditing ? 'PUT' : 'POST',
            body: JSON.stringify(bookPayload),
          }
        )
      } catch (apiError) {
        // Remove the uploaded image if the API fails.
        if (uploadedFilePath) {
          const { error: cleanupError } = await supabase.storage
            .from(BOOK_COVERS_BUCKET)
            .remove([uploadedFilePath])

          if (cleanupError) {
            console.error(
              'Could not remove unused cover:',
              cleanupError.message
            )
          }
        }

        throw new Error(
          `Book could not be saved: ${apiError.message}`
        )
      }

      // -----------------------------------------
      // SUCCESS
      // -----------------------------------------

      setBookImageFile(null)
      setBookCopies([])
      setModal(null)
      setSelectedBook(null)
      setBookForm(emptyBook)

      await fetchBooks()

      showSuccess(
        isEditing
          ? 'Book information updated successfully.'
          : 'New book and physical copies added successfully.'
      )
    } catch (err) {
      console.error('Book submission error:', err)

      setError(err.message || 'Failed to save book.')
    } finally {
      setSubmitting(false)
    }
  }

  // -----------------------------------------
  // BOOK COPIES
  // -----------------------------------------

  const openCopies = async (book) => {
    try {
      setSubmitting(true)

      const data = await apiRequest(`/books/${book.id}`)

      const fullBook = data.book || data.data || data

      setSelectedBook(fullBook)
      setModal('copies')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const openAddCopy = () => {
    setSelectedCopy(null)
    setCopyRfid('')
    setCopyStatus('GOOD')
    setModal('copy')
  }

  const openEditCopy = (copy) => {
    setSelectedCopy(copy)
    setCopyRfid(copy.rfidTag || '')
    setCopyStatus(copy.status || 'GOOD')
    setModal('copy')
  }

  const handleCopySubmit = async (e) => {
    e.preventDefault()

    if (!selectedBook) {
      setError('No book selected.')
      return
    }

    setSubmitting(true)
    setError('')
    setSuccess('')

    try {
      const isEditing = Boolean(selectedCopy)

      const payload = {
        rfidTag: copyRfid.trim() || null,
        status: copyStatus,
      }

      await apiRequest(
        isEditing
          ? `/books/copies/${selectedCopy.id}`
          : `/books/${selectedBook.id}/copies`,
        {
          method: isEditing ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        }
      )

      const bookId = selectedBook.id
      const data = await apiRequest(`/books/${bookId}`)
      const updatedBook = data.book || data.data || data

      setSelectedBook(updatedBook)
      setSelectedCopy(null)
      setCopyRfid('')
      setCopyStatus('GOOD')
      setModal('copies')

      await fetchBooks()

      showSuccess(
        isEditing
          ? 'Book copy updated successfully.'
          : 'New book copy added successfully.'
      )

    } catch (err) {
      console.error('Book copy submission error:', err)
      setError(err.message || 'Failed to save book copy.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteCopy = async (copy) => {
    const confirmed = window.confirm(
      `Delete this book copy${copy.rfidTag ? ` (${copy.rfidTag})` : ''}? This action cannot be undone.`
    )

    if (!confirmed) return

    setSubmitting(true)

    try {
      await apiRequest(`/books/copies/${copy.id}`, {
        method: 'DELETE',
      })

      const data = await apiRequest(`/books/${selectedBook.id}`)

      const updatedBook = data.book || data.data || data

      setSelectedBook(updatedBook)

      await fetchBooks()

      showSuccess('Book copy deleted successfully.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  // -----------------------------------------
  // ARCHIVE / RESTORE
  // -----------------------------------------

  const handleArchive = async (book) => {
    const confirmed = window.confirm(
      `Archive "${book.title}"? It will no longer appear in the active inventory.`
    )

    if (!confirmed) return

    setSubmitting(true)

    try {
      await apiRequest(`/books/${book.id}/archive`, {
        method: 'PATCH',
      })

      await fetchBooks()

      showSuccess('Book archived successfully.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleRestore = async (book) => {
    const confirmed = window.confirm(
      `Restore "${book.title}" to the active inventory?`
    )

    if (!confirmed) return

    setSubmitting(true)

    try {
      await apiRequest(`/books/${book.id}/restore`, {
        method: 'PATCH',
      })

      await fetchBooks()

      showSuccess('Book restored successfully.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  // -----------------------------------------
  // RENDER
  // -----------------------------------------

  return (
    <div className="min-h-screen bg-[#F5F7FB] p-4 sm:p-6 lg:p-8">

      <InventoryHeader
        activeTab={activeTab}
        onAddBook={openAddBook}
      />

      <InventoryAlerts
        error={error}
        success={success}
        onClearError={() => setError('')}
      />

      <InventoryStats
        bookCount={books.length}
        totalCopies={totalCopies}
        availableCopies={availableCopies}
        borrowedCopies={borrowedCopies}
      />

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">

        <InventoryTabs
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          activeCount={books.length}
          archivedCount={archivedBooks.length}
        />

        <InventoryToolbar
          search={search}
          setSearch={setSearch}
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          categories={categories}
          onRefresh={fetchBooks}
          loading={loading}
        />

        <BooksTable
          books={paginatedBooks}
          loading={loading}
          search={search}
          activeTab={activeTab}
          getTotalCopies={getTotalCopies}
          getAvailableCopies={getAvailableCopies}
          onOpenCopies={openCopies}
          onEditBook={openEditBook}
          onArchive={handleArchive}
          onRestore={handleRestore}
        />

        {!loading && (
          <InventoryPagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={displayedBooks.length}
            itemsPerPage={ITEMS_PER_PAGE}
            setCurrentPage={setCurrentPage}
          />
        )}

      </div>

      {/* ADD / EDIT BOOK MODAL */}
      {modal === 'book' && (
        <BookModal
          selectedBook={selectedBook}
          bookForm={bookForm}
          setBookForm={setBookForm}
          imageFile={bookImageFile}
          setImageFile={setBookImageFile}
          submitting={submitting}
          onClose={closeModal}
          onSubmit={handleBookSubmit}

          // Physical copies are for adding books only.
          bookCopies={bookCopies}
          onAddBookCopy={addBookCopy}
          onRemoveBookCopy={removeBookCopy}
          onUpdateBookCopy={updateBookCopy}
        />
      )}

      {/* BOOK COPIES MODAL */}
      {modal === 'copies' && selectedBook && (
        <CopiesModal
          book={selectedBook}
          submitting={submitting}
          getCopies={getCopies}
          getTotalCopies={getTotalCopies}
          getAvailableCopies={getAvailableCopies}
          getBorrowedCopies={getBorrowedCopies}
          onClose={closeModal}
          onAddCopy={openAddCopy}
          onEditCopy={openEditCopy}
          onDeleteCopy={handleDeleteCopy}
        />
      )}

      {/* ADD / EDIT COPY MODAL */}
      {modal === 'copy' && selectedBook && (
        <CopyModal
          book={selectedBook}
          selectedCopy={selectedCopy}
          copyRfid={copyRfid}
          setCopyRfid={setCopyRfid}
          copyStatus={copyStatus}
          setCopyStatus={setCopyStatus}
          submitting={submitting}
          onClose={closeModal}
          onSubmit={handleCopySubmit}
          onCancel={() => setModal('copies')}
        />
      )}

    </div>
  )
}

export default BooksInventory
