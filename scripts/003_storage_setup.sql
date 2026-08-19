-- 003_storage_setup.sql
-- Storage RLS policies for course-materials and avatars buckets
-- Run AFTER creating the buckets in the Supabase dashboard

-- ============================================================
-- course-materials bucket (private)
-- ============================================================

CREATE POLICY "Users can upload their own course materials"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'course-materials'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can view their own course materials"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'course-materials'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete their own course materials"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'course-materials'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================
-- avatars bucket (public)
-- ============================================================

CREATE POLICY "Avatar images are publicly accessible"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "Users can upload their own avatar"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can update their own avatar"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete their own avatar"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
