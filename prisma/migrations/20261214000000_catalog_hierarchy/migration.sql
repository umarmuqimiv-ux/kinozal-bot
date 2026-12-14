ALTER TABLE "Movie"
    ADD COLUMN IF NOT EXISTS "collectionId" INTEGER,
    ADD COLUMN IF NOT EXISTS "storageMessageId" INTEGER;

CREATE TABLE IF NOT EXISTS "Collection" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Collection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Series" (
    "id" SERIAL NOT NULL,
    "code" INTEGER NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "posterFileId" VARCHAR(512),
    "collectionId" INTEGER,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Series_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Series_collectionId_fkey"
        FOREIGN KEY ("collectionId") REFERENCES "Collection"("id")
        ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "Season" (
    "id" SERIAL NOT NULL,
    "seriesId" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Season_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Season_seriesId_fkey"
        FOREIGN KEY ("seriesId") REFERENCES "Series"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "Episode" (
    "id" SERIAL NOT NULL,
    "seasonId" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,
    "fileId" VARCHAR(512) NOT NULL,
    "fileType" VARCHAR(32) NOT NULL DEFAULT 'video',
    "storageMessageId" INTEGER,
    "duration" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Episode_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Episode_seasonId_fkey"
        FOREIGN KEY ("seasonId") REFERENCES "Season"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'Movie_collectionId_fkey'
          AND conrelid = '"Movie"'::regclass
    ) THEN
        ALTER TABLE "Movie"
            ADD CONSTRAINT "Movie_collectionId_fkey"
            FOREIGN KEY ("collectionId") REFERENCES "Collection"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "Collection_name_key" ON "Collection"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "Series_code_key" ON "Series"("code");
CREATE INDEX IF NOT EXISTS "Movie_collectionId_idx" ON "Movie"("collectionId");
CREATE INDEX IF NOT EXISTS "Series_collectionId_idx" ON "Series"("collectionId");
CREATE INDEX IF NOT EXISTS "Series_isPublished_createdAt_idx" ON "Series"("isPublished", "createdAt" DESC);
CREATE UNIQUE INDEX IF NOT EXISTS "Season_seriesId_number_key" ON "Season"("seriesId", "number");
CREATE UNIQUE INDEX IF NOT EXISTS "Episode_seasonId_number_key" ON "Episode"("seasonId", "number");
