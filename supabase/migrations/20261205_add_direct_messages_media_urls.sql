ALTER TABLE public.direct_messages
ADD COLUMN IF NOT EXISTS media_urls text[] NOT NULL DEFAULT '{}';
