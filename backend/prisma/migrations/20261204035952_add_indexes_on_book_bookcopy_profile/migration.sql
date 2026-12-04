-- CreateIndex
CREATE INDEX "Book_archived_at_createdAt_idx" ON "Book"("archived_at", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Book_category_archived_at_idx" ON "Book"("category", "archived_at");

-- CreateIndex
CREATE INDEX "Book_title_idx" ON "Book"("title");

-- CreateIndex
CREATE INDEX "Book_author_idx" ON "Book"("author");

-- CreateIndex
CREATE INDEX "BookCopy_bookId_available_idx" ON "BookCopy"("bookId", "available");

-- CreateIndex
CREATE INDEX "BookCopy_status_idx" ON "BookCopy"("status");

-- CreateIndex
CREATE INDEX "profiles_approval_status_created_at_idx" ON "profiles"("approval_status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "profiles_role_approval_status_idx" ON "profiles"("role", "approval_status");

-- CreateIndex
CREATE INDEX "profiles_full_name_idx" ON "profiles"("full_name");

-- CreateIndex
CREATE INDEX "profiles_outstandingBalance_idx" ON "profiles"("outstandingBalance");
