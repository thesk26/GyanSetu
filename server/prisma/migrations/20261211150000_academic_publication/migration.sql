CREATE TYPE "AcademicContentStatus" AS ENUM ('DRAFT', 'UNDER_REVIEW', 'PUBLISHED', 'ARCHIVED');

ALTER TABLE "Subject"
  ADD COLUMN "status" "AcademicContentStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "publishedAt" TIMESTAMP(3);

ALTER TABLE "SubjectOffering"
  ADD COLUMN "status" "AcademicContentStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "publishedAt" TIMESTAMP(3);
