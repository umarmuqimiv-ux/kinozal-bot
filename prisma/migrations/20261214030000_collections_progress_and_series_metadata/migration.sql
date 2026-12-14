ALTER TABLE "Collection"
    ADD COLUMN IF NOT EXISTS "coverFileId" VARCHAR(512);

ALTER TABLE "Series"
    ADD COLUMN IF NOT EXISTS "description" TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "aliases" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN IF NOT EXISTS "views" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "CollectionItem" (
    "id" SERIAL NOT NULL,
    "collectionId" INTEGER NOT NULL,
    "movieId" INTEGER,
    "seriesId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CollectionItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CollectionItem_exactly_one_target_check"
        CHECK (num_nonnulls("movieId", "seriesId") = 1),
    CONSTRAINT "CollectionItem_collectionId_fkey"
        FOREIGN KEY ("collectionId") REFERENCES "Collection"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CollectionItem_movieId_fkey"
        FOREIGN KEY ("movieId") REFERENCES "Movie"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CollectionItem_seriesId_fkey"
        FOREIGN KEY ("seriesId") REFERENCES "Series"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CollectionItem_collectionId_movieId_key"
    ON "CollectionItem"("collectionId", "movieId");
CREATE UNIQUE INDEX IF NOT EXISTS "CollectionItem_collectionId_seriesId_key"
    ON "CollectionItem"("collectionId", "seriesId");
CREATE INDEX IF NOT EXISTS "CollectionItem_movieId_idx" ON "CollectionItem"("movieId");
CREATE INDEX IF NOT EXISTS "CollectionItem_seriesId_idx" ON "CollectionItem"("seriesId");

INSERT INTO "CollectionItem" ("collectionId", "movieId")
SELECT "collectionId", "id" FROM "Movie" WHERE "collectionId" IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO "CollectionItem" ("collectionId", "seriesId")
SELECT "collectionId", "id" FROM "Series" WHERE "collectionId" IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS "WatchProgress" (
    "id" SERIAL NOT NULL,
    "userId" BIGINT NOT NULL,
    "movieId" INTEGER,
    "episodeId" INTEGER,
    "seriesId" INTEGER,
    "watched" BOOLEAN NOT NULL DEFAULT false,
    "lastOpenedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WatchProgress_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WatchProgress_exactly_one_target_check"
        CHECK (
            ("movieId" IS NOT NULL AND "episodeId" IS NULL AND "seriesId" IS NULL)
            OR
            ("movieId" IS NULL AND "episodeId" IS NOT NULL AND "seriesId" IS NOT NULL)
        ),
    CONSTRAINT "WatchProgress_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WatchProgress_movieId_fkey"
        FOREIGN KEY ("movieId") REFERENCES "Movie"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WatchProgress_episodeId_fkey"
        FOREIGN KEY ("episodeId") REFERENCES "Episode"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WatchProgress_seriesId_fkey"
        FOREIGN KEY ("seriesId") REFERENCES "Series"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "WatchProgress_user_movie_key"
    ON "WatchProgress"("userId", "movieId") WHERE "movieId" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "WatchProgress_user_episode_key"
    ON "WatchProgress"("userId", "episodeId") WHERE "episodeId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "WatchProgress_userId_lastOpenedAt_idx"
    ON "WatchProgress"("userId", "lastOpenedAt" DESC);
CREATE INDEX IF NOT EXISTS "WatchProgress_movieId_idx" ON "WatchProgress"("movieId");
CREATE INDEX IF NOT EXISTS "WatchProgress_episodeId_idx" ON "WatchProgress"("episodeId");
CREATE INDEX IF NOT EXISTS "WatchProgress_seriesId_idx" ON "WatchProgress"("seriesId");

CREATE TABLE IF NOT EXISTS "View" (
    "id" SERIAL NOT NULL,
    "userId" BIGINT NOT NULL,
    "movieId" INTEGER,
    "seriesId" INTEGER,
    "viewDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "View_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "View_exactly_one_target_check"
        CHECK (num_nonnulls("movieId", "seriesId") = 1),
    CONSTRAINT "View_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "View_movieId_fkey"
        FOREIGN KEY ("movieId") REFERENCES "Movie"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "View_seriesId_fkey"
        FOREIGN KEY ("seriesId") REFERENCES "Series"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "View_user_movie_date_key"
    ON "View"("userId", "movieId", "viewDate") WHERE "movieId" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "View_user_series_date_key"
    ON "View"("userId", "seriesId", "viewDate") WHERE "seriesId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "View_userId_viewDate_idx" ON "View"("userId", "viewDate");
