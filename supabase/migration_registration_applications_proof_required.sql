-- Idempotent record of live check constraint registration_applications_proof_required.
-- pending registration rows require a non-empty verification_document_path.
-- Schema history only; do not apply (Joseph applies SQL). No drops, no renames, no RLS/policy changes.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'registration_applications_proof_required'
      AND conrelid = 'public.registration_applications'::regclass
  ) THEN
    ALTER TABLE public.registration_applications
      ADD CONSTRAINT registration_applications_proof_required
      CHECK (
        status <> 'pending'
        OR (verification_document_path IS NOT NULL AND verification_document_path <> '')
      );
  END IF;
END $$;
