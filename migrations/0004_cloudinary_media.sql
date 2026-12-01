ALTER TABLE media ADD COLUMN provider TEXT NOT NULL DEFAULT 'r2' CHECK(provider IN ('r2','cloudinary'));
ALTER TABLE media ADD COLUMN public_id TEXT;
ALTER TABLE media ADD COLUMN delivery_url TEXT;
