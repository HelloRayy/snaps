-- ========================================================
-- DIRECT MESSAGES: REPLY, EDIT & DELETE HARDENING
-- 1. Tambah kolom reply_to_message_id & edited_at pada public.direct_messages
-- 2. Trigger proteksi UPDATE agar hanya pengirim (sender_id) yang bisa mengedit teks
-- ========================================================

ALTER TABLE public.direct_messages
  ADD COLUMN IF NOT EXISTS reply_to_message_id uuid REFERENCES public.direct_messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS edited_at timestamp with time zone;

CREATE INDEX IF NOT EXISTS idx_direct_messages_reply_to
  ON public.direct_messages(reply_to_message_id)
  WHERE reply_to_message_id IS NOT NULL;

-- Pastikan hanya pengirim asli yang dapat mengubah message_text atau edited_at,
-- sedangkan penerima tetap diperbolehkan mengubah is_read = true.
CREATE OR REPLACE FUNCTION public.fn_guard_direct_message_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.message_text IS DISTINCT FROM OLD.message_text)
     OR (NEW.edited_at IS DISTINCT FROM OLD.edited_at) THEN
    IF auth.uid() IS DISTINCT FROM OLD.sender_id THEN
      RAISE EXCEPTION 'Hanya pengirim yang dapat mengedit isi pesan ini.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_direct_message_update ON public.direct_messages;
CREATE TRIGGER trg_guard_direct_message_update
  BEFORE UPDATE ON public.direct_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_guard_direct_message_update();

NOTIFY pgrst, 'reload schema';
