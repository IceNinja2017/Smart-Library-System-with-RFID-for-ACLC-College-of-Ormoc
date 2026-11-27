-- CreateEnum
CREATE TYPE "ConditionStatus" AS ENUM ('GOOD', 'MISSING', 'DAMAGED');

-- AlterTable
ALTER TABLE "BookCopy" ADD COLUMN     "status" "ConditionStatus" NOT NULL DEFAULT 'GOOD';
