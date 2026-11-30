import prisma from "../config/database.js";

// POST /api/books

export const addBook = async (req, res) => {
  try {
    const {
      title,
      author,
      isbn,
      category,
      shelfNumber,
      imageUrl,
      synopsis,
      copies,
    } = req.body

    // Validate required book information
    if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof author !== 'string' ||
      !author.trim()
    ) {
      return res.status(400).json({
        message: 'Book title and author are required.',
      })
    }

    // Require at least one physical copy
    if (!Array.isArray(copies) || copies.length === 0) {
      return res.status(400).json({
        message: 'Add at least one physical book copy.',
      })
    }

    // Allowed physical copy conditions
    const validStatuses = ['GOOD', 'MISSING', 'DAMAGED']

    // Validate each physical copy
    for (let i = 0; i < copies.length; i++) {
      const copy = copies[i]

      if (!copy || typeof copy !== 'object' || Array.isArray(copy)) {
        return res.status(400).json({
          message: `Copy ${i + 1} has invalid data.`,
        })
      }

      // Validate RFID tag
      if (
        copy.rfidTag != null &&
        (typeof copy.rfidTag !== 'string' || !copy.rfidTag.trim())
      ) {
        return res.status(400).json({
          message: `RFID tag for copy ${i + 1} must be a non-empty string or null.`,
        })
      }

      // Validate physical condition
      if (
        copy.status != null &&
        !validStatuses.includes(copy.status)
      ) {
        return res.status(400).json({
          message: `Copy ${i + 1} has an invalid condition status.`,
        })
      }
    }

    // Normalize and validate optional fields
    const normalizedIsbn =
      typeof isbn === 'string' ? isbn.trim() || null : isbn ?? null

    const normalizedCategory =
      typeof category === 'string' && category.trim()
        ? category.trim()
        : 'General'

    const normalizedShelf =
      typeof shelfNumber === 'string'
        ? shelfNumber.trim() || null
        : shelfNumber ?? null

    const normalizedImageUrl =
      typeof imageUrl === 'string'
        ? imageUrl.trim() || null
        : imageUrl ?? null

    const normalizedSynopsis =
      typeof synopsis === 'string'
        ? synopsis.trim() || null
        : synopsis ?? null

    if (
      (normalizedIsbn !== null && typeof normalizedIsbn !== 'string') ||
      (normalizedShelf !== null && typeof normalizedShelf !== 'string') ||
      (normalizedImageUrl !== null &&
        typeof normalizedImageUrl !== 'string') ||
      (normalizedSynopsis !== null &&
        typeof normalizedSynopsis !== 'string')
    ) {
      return res.status(400).json({
        message:
          'ISBN, shelf number, image URL, and synopsis must be strings or null.',
      })
    }

    // Avoid duplicate RFID tags within this request
    const rfidTags = copies
      .map((copy) =>
        typeof copy.rfidTag === 'string'
          ? copy.rfidTag.trim()
          : null
      )
      .filter(Boolean)

    if (new Set(rfidTags).size !== rfidTags.length) {
      return res.status(400).json({
        message: 'Each physical copy must have a unique RFID tag.',
      })
    }

    // Create one catalogue entry and all its physical copies.
    // Prisma's nested write is atomic.
    const book = await prisma.book.create({
      data: {
        title: title.trim(),
        author: author.trim(),
        isbn: normalizedIsbn,
        category: normalizedCategory,
        shelfNumber: normalizedShelf,
        imageUrl: normalizedImageUrl,
        synopsis: normalizedSynopsis,

        copies: {
          create: copies.map((copy) => {
            const status = copy.status || 'GOOD'

            return {
              rfidTag:
                typeof copy.rfidTag === 'string'
                  ? copy.rfidTag.trim() || null
                  : null,

              status,

              // Only GOOD copies are initially available
              available: status === 'GOOD',
            }
          }),
        },
      },
      include: {
        copies: true,
      },
    })

    return res.status(201).json({
      message: 'Book and physical copies added successfully.',
      data: book,
    })
  } catch (error) {
    console.error('Add book error:', error)

    if (
      error instanceof prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return res.status(409).json({
        message:
          'The ISBN or an RFID tag already exists. Please check the values and try again.',
      })
    }

    return res.status(500).json({
      message: 'Failed to add book.',
    })
  }
}

// POST /api/books/:bookId/copies
export const addBookCopy = async (req, res) => {
  try {
    const { bookId } = req.params
    const { rfidTag, status } = req.body

    // Allowed physical copy conditions
    const validStatuses = ['GOOD', 'MISSING', 'DAMAGED']

    // Validate optional RFID tag
    if (
      rfidTag != null &&
      (typeof rfidTag !== 'string' || !rfidTag.trim())
    ) {
      return res.status(400).json({
        message: 'RFID tag must be a non-empty string or null.',
      })
    }

    // Default condition to GOOD
    const normalizedStatus = status || 'GOOD'

    // Validate physical condition
    if (!validStatuses.includes(normalizedStatus)) {
      return res.status(400).json({
        message: 'Invalid condition status. Use GOOD, MISSING, or DAMAGED.',
      })
    }

    // Check whether the catalogue book exists
    const existingBook = await prisma.book.findUnique({
      where: { id: bookId },
      select: { id: true, title: true },
    })

    if (!existingBook) {
      return res.status(404).json({
        message: 'Book not found.',
      })
    }

    // Create a physical copy linked to the existing book
    const copy = await prisma.bookCopy.create({
      data: {
        bookId: existingBook.id,

        rfidTag:
          typeof rfidTag === 'string'
            ? rfidTag.trim() || null
            : null,

        status: normalizedStatus,

        // Only GOOD copies are initially available
        available: normalizedStatus === 'GOOD',
      },
    })

    return res.status(201).json({
      message: 'Physical book copy added successfully.',
      data: copy,
    })
  } catch (error) {
    console.error('Add book copy error:', error)

    if (
      error instanceof prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return res.status(409).json({
        message: 'This RFID tag is already registered to another copy.',
      })
    }

    return res.status(500).json({
      message: 'Failed to add physical book copy.',
    })
  }
}

// GET /api/books
// List active books
// GET /api/books?search=harry&author=Rowling&category=Fantasy
export const getBooks = async (req, res) => {
  try {
    const { search, author, category } = req.query

    const where = {
      archivedAt: null,
    }

    // Main Search: Book title or ISBN only
    if (typeof search === 'string' && search.trim()) {
      const keyword = search.trim()

      where.OR = [
        {
          title: {
            contains: keyword,
            mode: 'insensitive',
          },
        },
        {
          isbn: {
            contains: keyword,
            mode: 'insensitive',
          },
        },
      ]
    }

    // Author Filter: Author name only
    if (typeof author === 'string' && author.trim()) {
      where.author = {
        contains: author.trim(),
        mode: 'insensitive',
      }
    }

    // Category Filter: Category name only
    if (typeof category === 'string' && category.trim()) {
      where.category = {
        contains: category.trim(),
        mode: 'insensitive',
      }
    }

    const books = await prisma.book.findMany({
      where,
      include: {
        copies: {
          select: {
            available: true,
            rfidTag: true,
            status: true,
            createdAt: true,
          },
        },
        _count: {
          select: { copies: true },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return res.status(200).json({
      data: books,
    })
  } catch (error) {
    console.error('Get books error:', error)

    return res.status(500).json({
      message: 'Failed to fetch books.',
    })
  }
}

// GET /api/books/:bookId
// Get one active book and its physical copies
export const getBookById = async (req, res) => {
  try {
    const { bookId } = req.params

    const book = await prisma.book.findFirst({
      where: {
        id: bookId,
        archivedAt: null,
      },
      include: {
        copies: true,
      },
    })

    if (!book) {
      return res.status(404).json({ message: 'Book not found.' })
    }

    return res.status(200).json({ data: book })
  } catch (error) {
    console.error('Get book error:', error)
    return res.status(500).json({ message: 'Failed to fetch book.' })
  }
}

// PUT /api/books/:bookId
// Update catalogue information only, not physical copies
export const updateBook = async (req, res) => {
  try {
    const { bookId } = req.params

    const {
      title,
      author,
      isbn,
      category,
      shelfNumber,
      imageUrl,
      synopsis,
      copies,
    } = req.body

    const validStatuses = ['GOOD', 'MISSING', 'DAMAGED']

    // 1. Check that the book exists and is not archived
    const existingBook = await prisma.book.findFirst({
      where: {
        id: bookId,
        archivedAt: null,
      },
    })

    if (!existingBook) {
      return res.status(404).json({
        message: 'Active book not found.',
      })
    }

    // 2. Validate the copies payload, if supplied
    if (copies !== undefined) {
      if (!Array.isArray(copies)) {
        return res.status(400).json({
          message: 'Copies must be an array.',
        })
      }

      for (let i = 0; i < copies.length; i++) {
        const copy = copies[i]

        if (
          !copy ||
          typeof copy !== 'object' ||
          Array.isArray(copy) ||
          typeof copy.id !== 'string' ||
          !copy.id.trim()
        ) {
          return res.status(400).json({
            message: `Copy ${i + 1} must have a valid copy ID.`,
          })
        }

        // Validate RFID tag
        if (
          !Object.prototype.hasOwnProperty.call(copy, 'rfidTag') ||
          (copy.rfidTag !== null &&
            (typeof copy.rfidTag !== 'string' ||
              !copy.rfidTag.trim()))
        ) {
          return res.status(400).json({
            message: `Copy ${i + 1} must provide an RFID tag or null.`,
          })
        }

        // Validate condition if supplied
        if (
          copy.status !== undefined &&
          !validStatuses.includes(copy.status)
        ) {
          return res.status(400).json({
            message: `Copy ${i + 1} has an invalid condition status. Use GOOD, MISSING, or DAMAGED.`,
          })
        }
      }

      // Prevent the same copy from being submitted more than once
      const copyIds = copies.map((copy) => copy.id.trim())

      if (new Set(copyIds).size !== copyIds.length) {
        return res.status(400).json({
          message: 'A copy cannot be included more than once.',
        })
      }

      // Normalize tags and prevent duplicates within this request
      const rfidTags = copies
        .map((copy) =>
          typeof copy.rfidTag === 'string'
            ? copy.rfidTag.trim()
            : null
        )
        .filter(Boolean)

      if (new Set(rfidTags).size !== rfidTags.length) {
        return res.status(400).json({
          message: 'Each copy must have a unique RFID tag.',
        })
      }
    }

    // 3. Prepare book fields for updating
    const data = {}

    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({
          message: 'Title must be a non-empty string.',
        })
      }

      data.title = title.trim()
    }

    if (author !== undefined) {
      if (typeof author !== 'string' || !author.trim()) {
        return res.status(400).json({
          message: 'Author must be a non-empty string.',
        })
      }

      data.author = author.trim()
    }

    if (isbn !== undefined) {
      if (isbn !== null && typeof isbn !== 'string') {
        return res.status(400).json({
          message: 'ISBN must be a string or null.',
        })
      }

      data.isbn =
        typeof isbn === 'string' ? isbn.trim() || null : null
    }

    if (category !== undefined) {
      if (typeof category !== 'string' || !category.trim()) {
        return res.status(400).json({
          message: 'Category must be a non-empty string.',
        })
      }

      data.category = category.trim()
    }

    if (shelfNumber !== undefined) {
      if (shelfNumber !== null && typeof shelfNumber !== 'string') {
        return res.status(400).json({
          message: 'Shelf number must be a string or null.',
        })
      }

      data.shelfNumber =
        typeof shelfNumber === 'string'
          ? shelfNumber.trim() || null
          : null
    }

    if (imageUrl !== undefined) {
      if (imageUrl !== null && typeof imageUrl !== 'string') {
        return res.status(400).json({
          message: 'Image URL must be a string or null.',
        })
      }

      data.imageUrl =
        typeof imageUrl === 'string'
          ? imageUrl.trim() || null
          : null
    }

    // Validate and update optional synopsis
    if (synopsis !== undefined) {
      if (synopsis !== null && typeof synopsis !== 'string') {
        return res.status(400).json({
          message: 'Synopsis must be a string or null.',
        })
      }

      data.synopsis =
        typeof synopsis === 'string'
          ? synopsis.trim() || null
          : null
    }

    // 4. Update book and its specified copies atomically
    const updatedBook = await prisma.$transaction(async (tx) => {
      if (copies !== undefined && copies.length > 0) {
        // Ensure every copy belongs to this book
        const existingCopies = await tx.bookCopy.findMany({
          where: {
            bookId,
            id: {
              in: copies.map((copy) => copy.id.trim()),
            },
          },
          select: {
            id: true,
          },
        })

        if (existingCopies.length !== copies.length) {
          const error = new Error(
            'One or more copies do not belong to this book.'
          )
          error.statusCode = 400
          throw error
        }

        // Check whether any requested RFID tag belongs to
        // a different copy, including copies of other books
        const requestedTags = copies
          .map((copy) =>
            typeof copy.rfidTag === 'string'
              ? copy.rfidTag.trim() || null
              : null
          )
          .filter(Boolean)

        if (requestedTags.length > 0) {
          const conflictingCopy = await tx.bookCopy.findFirst({
            where: {
              rfidTag: { in: requestedTags },
              id: {
                notIn: copies.map((copy) => copy.id.trim()),
              },
            },
            select: { id: true },
          })

          if (conflictingCopy) {
            const error = new Error(
              'One or more RFID tags are already assigned to another copy.'
            )
            error.statusCode = 409
            throw error
          }
        }

        // Apply RFID and condition changes to each existing copy
        for (const copy of copies) {
          const copyData = {
            rfidTag:
              typeof copy.rfidTag === 'string'
                ? copy.rfidTag.trim() || null
                : null,
          }

          // Only update condition when status is provided
          if (copy.status !== undefined) {
            copyData.status = copy.status

            // Unusable copies must not be borrowable
            if (copy.status === 'MISSING' || copy.status === 'DAMAGED') {
              copyData.available = false
            }
          }

          await tx.bookCopy.update({
            where: {
              id: copy.id.trim(),
            },
            data: copyData,
          })
        }
      }

      // Update catalogue information
      await tx.book.update({
        where: { id: bookId },
        data,
      })

      // Return the updated book and its physical copies
      return tx.book.findUnique({
        where: { id: bookId },
        include: {
          copies: true,
          _count: {
            select: { copies: true },
          },
        },
      })
    })

    return res.status(200).json({
      message: 'Book and copy details updated successfully.',
      data: updatedBook,
    })
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      })
    }

    console.error('Update book error:', error)

    if (
      error instanceof prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return res.status(409).json({
        message: 'That ISBN or RFID tag is already assigned.',
      })
    }

    return res.status(500).json({
      message: 'Failed to update book.',
    })
  }
}

export const updateBookCopy = async (req, res) => {
  try {
    const { copyId } = req.params
    const { rfidTag, status } = req.body

    const validStatuses = ['GOOD', 'MISSING', 'DAMAGED']

    // Check whether the copy exists
    const existingCopy = await prisma.bookCopy.findUnique({
      where: { id: copyId },
    })

    if (!existingCopy) {
      return res.status(404).json({
        message: 'Book copy not found.',
      })
    }

    // Validate RFID tag if provided
    if (rfidTag !== undefined) {
      if (
        rfidTag !== null &&
        (typeof rfidTag !== 'string' || !rfidTag.trim())
      ) {
        return res.status(400).json({
          message: 'RFID tag must be a non-empty string or null.',
        })
      }
    }

    // Validate condition if provided
    if (status !== undefined && !validStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid condition status. Use GOOD, MISSING, or DAMAGED.',
      })
    }

    // Prepare update fields
    const data = {}

    if (rfidTag !== undefined) {
      data.rfidTag =
        typeof rfidTag === 'string' ? rfidTag.trim() : null
    }

    if (status !== undefined) {
      data.status = status

      if (status === 'MISSING' || status === 'DAMAGED') {
        data.available = false
      }

      if (status === 'GOOD') {
        // Check whether the copy is currently borrowed
        const activeBorrow = await prisma.borrowTransaction.findFirst({
          where: {
            bookCopyId: copyId,
            returnedAt: null,
          },
          select: {
            id: true,
          },
        })

        // A borrowed copy must remain unavailable
        data.available = !activeBorrow
      }
    }

    const updatedCopy = await prisma.bookCopy.update({
      where: { id: copyId },
      data,
      include: {
        book: true,
      },
    })

    return res.status(200).json({
      message: 'Book copy updated successfully.',
      copy: updatedCopy,
    })
  } catch (error) {
    console.error('Update book copy error:', error)

    if (error.code === 'P2002') {
      return res.status(409).json({
        message: 'That RFID tag is already assigned to another book copy.',
      })
    }

    return res.status(500).json({
      message: 'Failed to update book copy.',
    })
  }
}

// DELETE /api/books/:bookId
// Soft-delete: archive the book instead of permanently deleting it
export const archiveBook = async (req, res) => {
  try {
    const { bookId } = req.params

    const book = await prisma.book.findFirst({
      where: { id: bookId, archivedAt: null },
      include: {
        copies: {
          include: {
            borrowTransactions: {
              where: { status: 'BORROWED' },
              select: { id: true },
              take: 1,
            },
          },
        },
      },
    })

    if (!book) {
      return res.status(404).json({
        message: 'Active book not found.',
      })
    }

    const hasBorrowedCopy = book.copies.some(
      (copy) => copy.borrowTransactions.length > 0
    )

    if (hasBorrowedCopy) {
      return res.status(409).json({
        message:
          'This book has a copy currently borrowed. Process its return before archiving the book.',
      })
    }

    const archivedBook = await prisma.book.update({
      where: { id: bookId },
      data: { archivedAt: new Date() },
    })

    return res.status(200).json({
      message: 'Book archived successfully.',
      data: archivedBook,
    })
  } catch (error) {
    console.error('Archive book error:', error)
    return res.status(500).json({ message: 'Failed to archive book.' })
  }
}

// GET /api/books/archive
// List archived books
export const getArchivedBooks = async (req, res) => {
  try {
    const books = await prisma.book.findMany({
      where: { archivedAt: { not: null } },
      include: {
        _count: { select: { copies: true } },
      },
      orderBy: { archivedAt: 'desc' },
    })

    return res.status(200).json({ data: books })
  } catch (error) {
    console.error('Get archived books error:', error)
    return res.status(500).json({
      message: 'Failed to fetch archived books.',
    })
  }
}

// PATCH /api/books/:bookId/restore
// Restore an archived book
export const restoreBook = async (req, res) => {
  try {
    const { bookId } = req.params

    const book = await prisma.book.findFirst({
      where: {
        id: bookId,
        archivedAt: { not: null },
      },
    })

    if (!book) {
      return res.status(404).json({
        message: 'Archived book not found.',
      })
    }

    const restoredBook = await prisma.book.update({
      where: { id: bookId },
      data: { archivedAt: null },
    })

    return res.status(200).json({
      message: 'Book restored successfully.',
      data: restoredBook,
    })
  } catch (error) {
    console.error('Restore book error:', error)
    return res.status(500).json({
      message: 'Failed to restore book.',
    })
  }
}


export const checkRfidTag = async (req, res) => {
  try {
    const { rfidTag, copyId } = req.body

    // Validate scanned RFID tag
    if (
      typeof rfidTag !== 'string' ||
      !rfidTag.trim()
    ) {
      return res.status(400).json({
        message: 'A valid RFID tag is required.',
      })
    }

    const normalizedTag = rfidTag.trim()

    // Check whether the scanned tag is already registered
    const existingCopy = await prisma.bookCopy.findFirst({
      where: {
        rfidTag: normalizedTag,

        // Exclude the current copy when updating its RFID tag
        ...(typeof copyId === 'string' && copyId.trim()
          ? {
              id: {
                not: copyId.trim(),
              },
            }
          : {}),
      },
      select: {
        id: true,
        bookId: true,
      },
    })

    if (existingCopy) {
      return res.status(409).json({
        available: false,
        message: 'This RFID tag is already registered.',
      })
    }

    return res.status(200).json({
      available: true,
      message: 'RFID tag is available for registration.',
    })
  } catch (error) {
    console.error('Check RFID tag error:', error)

    return res.status(500).json({
      message: 'Failed to validate RFID tag.',
    })
  }
}

// DELETE /api/books/copies/:copyId
export const deleteBookCopy = async (req, res) => {
  try {
    const { copyId } = req.params

    // Check whether the physical copy exists.
    const existingCopy = await prisma.bookCopy.findUnique({
      where: { id: copyId },
    })

    if (!existingCopy) {
      return res.status(404).json({
        message: 'Book copy not found.',
      })
    }

    // Prevent deletion if the copy is currently borrowed.
    if (!existingCopy.available) {
      return res.status(400).json({
        message: 'Cannot delete a borrowed book copy.',
      })
    }

    // Delete the physical copy.
    await prisma.bookCopy.delete({
      where: { id: copyId },
    })

    return res.status(200).json({
      message: 'Physical book copy deleted successfully.',
    })
  } catch (error) {
    console.error('Delete book copy error:', error)

    return res.status(500).json({
      message: 'Failed to delete physical book copy.',
    })
  }
}