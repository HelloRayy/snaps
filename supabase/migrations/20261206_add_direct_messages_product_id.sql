-- Add product_id column to direct_messages so product cards persist as message bubbles
ALTER TABLE public.direct_messages
ADD COLUMN IF NOT EXISTS product_id uuid REFERENCES public.posts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_direct_messages_product_id
ON public.direct_messages(product_id)
WHERE product_id IS NOT NULL;
