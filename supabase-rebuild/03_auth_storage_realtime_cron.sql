-- 03  Auth triggers, storage buckets + policies, realtime, cron jobs
-- Revven Supabase rebuild. Generated 2026-10-24 by replaying all 344 files in
-- supabase/migrations (plus the fixes listed in README) and dumping the result.
-- Run third. Requires 02.

SET search_path = public, extensions;

-- Auth triggers -----------------------------------------------------------
DROP TRIGGER IF EXISTS auth_users_audit_trg ON auth.users;
CREATE TRIGGER auth_users_audit_trg AFTER INSERT OR DELETE OR UPDATE ON auth.users FOR EACH ROW EXECUTE FUNCTION public.auth_users_audit_fn();
DROP TRIGGER IF EXISTS fsaos_row_signal_trg ON auth.users;
CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON auth.users FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Storage buckets ---------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('aurora-audio', 'aurora-audio', false, 26214400, ARRAY['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/x-m4a', 'audio/mp4', 'audio/aac']) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('avatars', 'avatars', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('chat-documents', 'chat-documents', false, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('chat-images', 'chat-images', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('coloring-pages', 'coloring-pages', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('ebook-images', 'ebook-images', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('knowledge-base-docs', 'knowledge-base-docs', false, 209715200, ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword', 'text/plain', 'text/markdown', 'text/csv', 'text/x-csv', 'application/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/octet-stream', 'application/x-cfb', 'application/zip']) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('knowledge-base-documents', 'knowledge-base-documents', false, 209715200, ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword', 'text/plain', 'text/markdown', 'application/json', 'text/csv']) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('landing-page-logos', 'landing-page-logos', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('landing-page-previews', 'landing-page-previews', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('lora-training', 'lora-training', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('music-tracks', 'music-tracks', true, 52428800, ARRAY['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/x-m4a', 'audio/mp4']) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('post-images', 'post-images', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('prompt-images', 'prompt-images', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('published-landing-pages', 'published-landing-pages', true, NULL, ARRAY['text/html', 'text/html; charset=utf-8']) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('style-thumbnails', 'style-thumbnails', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('user-images', 'user-images', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('user-library', 'user-library', false, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('user-uploads', 'user-uploads', false, 52428800, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('user-videos', 'user-videos', true, 524288000, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('user_uploads', 'user_uploads', false, 52428800, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/quicktime']) ON CONFLICT (id) DO NOTHING;

-- Storage policies --------------------------------------------------------
CREATE POLICY "Admins can upload prompt images for library" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'prompt-images'::text) AND has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Allow authenticated read access on lora-training" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING ((bucket_id = 'lora-training'::text));
CREATE POLICY "Anyone can view avatars" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'avatars'::text));
CREATE POLICY "Anyone can view preview pages" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'landing-page-previews'::text));
CREATE POLICY "Anyone can view prompt images" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'prompt-images'::text));
CREATE POLICY "Authenticated users can upload landing pages" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK ((bucket_id = 'published-landing-pages'::text));
CREATE POLICY "Authenticated users can upload previews" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'landing-page-previews'::text) AND (auth.uid() IS NOT NULL)));
CREATE POLICY "Owners can delete their landing pages" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'published-landing-pages'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Owners can update their landing pages" ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated
  USING (((bucket_id = 'published-landing-pages'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Post images are publicly accessible" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'post-images'::text));
CREATE POLICY "Public can read images" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'user-images'::text));
CREATE POLICY "Public can view chat images" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'chat-images'::text));
CREATE POLICY "Public can view ebook images" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'ebook-images'::text));
CREATE POLICY "Public can view music tracks" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'music-tracks'::text));
CREATE POLICY "Public read access for lora training images" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'lora-training'::text));
CREATE POLICY "Public read access for published landing pages" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'published-landing-pages'::text));
CREATE POLICY "Public read access for style thumbnails" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'style-thumbnails'::text));
CREATE POLICY "Public read access for user-videos" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING ((bucket_id = 'user-videos'::text));
CREATE POLICY "Public read coloring pages" ON storage.objects AS PERMISSIVE FOR SELECT TO anon
  USING ((bucket_id = 'coloring-pages'::text));
CREATE POLICY "Service role can manage all KB documents" ON storage.objects AS PERMISSIVE FOR ALL TO service_role
  USING ((bucket_id = 'knowledge-base-documents'::text))
  WITH CHECK ((bucket_id = 'knowledge-base-documents'::text));
CREATE POLICY "Service role can upload" ON storage.objects AS PERMISSIVE FOR INSERT TO service_role
  WITH CHECK ((bucket_id = 'user-uploads'::text));
CREATE POLICY "Users can delete documents from their own KBs" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'knowledge-base-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can delete files from their own KBs" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'knowledge-base-docs'::text) AND ((storage.foldername(name))[1] IN ( SELECT (knowledge_bases.id)::text AS id
   FROM knowledge_bases
  WHERE (knowledge_bases.user_id = auth.uid())))));
CREATE POLICY "Users can delete own aurora audio" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'aurora-audio'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can delete own ebook images" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'ebook-images'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can delete own videos" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'user-videos'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can delete their own avatar" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can delete their own documents" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'chat-documents'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can delete their own files in user-uploads" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'user-uploads'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can delete their own files in user_uploads" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'user_uploads'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can delete their own images" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'user-images'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can delete their own library images" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'user-library'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can delete their own logos" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'landing-page-logos'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can delete their own music tracks from storage" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'music-tracks'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can delete their own previews" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'landing-page-previews'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can delete their own prompt images" ON storage.objects AS PERMISSIVE FOR DELETE TO public
  USING (((bucket_id = 'prompt-images'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can delete their own uploads" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'user_uploads'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can read documents from their own KBs" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'knowledge-base-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can read own aurora audio" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING (((bucket_id = 'aurora-audio'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can read own files in user-uploads" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING (((bucket_id = 'user-uploads'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can read their own files in user_uploads" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'user_uploads'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can update their own avatar" ON storage.objects AS PERMISSIVE FOR UPDATE TO public
  USING (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can update their own files in user_uploads" ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated
  USING (((bucket_id = 'user_uploads'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can update their own library images" ON storage.objects AS PERMISSIVE FOR UPDATE TO public
  USING (((bucket_id = 'user-library'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can update their own prompt images" ON storage.objects AS PERMISSIVE FOR UPDATE TO public
  USING (((bucket_id = 'prompt-images'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can update their uploads in user-uploads bucket" ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated
  USING (((bucket_id = 'user-uploads'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can upload aurora audio" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'aurora-audio'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can upload documents to their own KBs" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'knowledge-base-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can upload ebook images" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'ebook-images'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can upload files to user_uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'user_uploads'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can upload their own avatar" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can upload their own chat images" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'chat-images'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can upload their own documents" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'chat-documents'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can upload their own files" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'user_uploads'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can upload their own library images" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'user-library'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND has_role(auth.uid(), 'beast'::app_role)));
CREATE POLICY "Users can upload their own logos" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'landing-page-logos'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can upload their own post images" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'post-images'::text) AND ((storage.foldername(name))[1] = 'scheduled-posts'::text) AND ((storage.foldername(name))[2] = (auth.uid())::text)));
CREATE POLICY "Users can upload their own prompt images" ON storage.objects AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((bucket_id = 'prompt-images'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can upload to own user-images folder" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'user-images'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can upload to their own KBs" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'knowledge-base-docs'::text) AND ((storage.foldername(name))[1] IN ( SELECT (knowledge_bases.id)::text AS id
   FROM knowledge_bases
  WHERE (knowledge_bases.user_id = auth.uid())))));
CREATE POLICY "Users can upload to user-uploads bucket" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'user-uploads'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can upload videos to own folder" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'user-videos'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users can view files from shared workspace KBs" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'knowledge-base-docs'::text) AND ((storage.foldername(name))[1] IN ( SELECT (knowledge_bases.id)::text AS id
   FROM knowledge_bases
  WHERE ((knowledge_bases.is_shared = true) AND (knowledge_bases.workspace_id IN ( SELECT workspace_members.workspace_id
           FROM workspace_members
          WHERE (workspace_members.user_id = auth.uid()))))))));
CREATE POLICY "Users can view files from their own KBs" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'knowledge-base-docs'::text) AND ((storage.foldername(name))[1] IN ( SELECT (knowledge_bases.id)::text AS id
   FROM knowledge_bases
  WHERE (knowledge_bases.user_id = auth.uid())))));
CREATE POLICY "Users can view their own chat images" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'chat-images'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can view their own documents" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING (((bucket_id = 'chat-documents'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can view their own library images" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING (((bucket_id = 'user-library'::text) AND (((auth.uid())::text = (storage.foldername(name))[1]) OR (EXISTS ( SELECT 1
   FROM user_images
  WHERE ((user_images.image_url ~~ ('%'::text || objects.name)) AND (user_images.is_public = true)))))));
CREATE POLICY "Users can view their own logos" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING (((bucket_id = 'landing-page-logos'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can view their own prompt images" ON storage.objects AS PERMISSIVE FOR SELECT TO public
  USING (((bucket_id = 'prompt-images'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users can view their own uploads" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'user_uploads'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users delete own coloring pages" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'coloring-pages'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users upload coloring pages" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'coloring-pages'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "Users view own coloring pages" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'coloring-pages'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "chat_documents_delete" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'chat-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "chat_documents_insert" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'chat-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "chat_documents_select" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'chat-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "chat_images_delete" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'chat-images'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "lora_training_delete" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'lora-training'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "lora_training_insert" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'lora-training'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "lora_training_select" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'lora-training'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "user_library_delete" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated
  USING (((bucket_id = 'user-library'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "user_library_insert" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'user-library'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "user_library_select" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
  USING (((bucket_id = 'user-library'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
CREATE POLICY "user_library_update" ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated
  USING (((bucket_id = 'user-library'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));

-- Realtime ----------------------------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_feed;
ALTER PUBLICATION supabase_realtime ADD TABLE public.community_posts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.forum_replies;
ALTER PUBLICATION supabase_realtime ADD TABLE public.forum_threads;
ALTER PUBLICATION supabase_realtime ADD TABLE public.knowledge_base_documents;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.suggestion_comments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.xp_transactions;

-- Cron jobs ---------------------------------------------------------------
SELECT cron.schedule('cleanup-old-chat-jobs-daily', '15 3 * * *', 'SELECT public.cleanup_old_chat_jobs();');
SELECT cron.schedule('cleanup-old-usage-logs-daily', '0 3 * * *', 'SELECT public.cleanup_old_usage_logs();');
SELECT cron.schedule('fsaos-ingest-sweep-v8', '15 seconds', 'SELECT public.fsaos_ingest_sweep();');
SELECT cron.schedule('fsaos-lifecycle-watchdog', '*/3 * * * *', 'SELECT * FROM public.fsaos_lifecycle_watchdog();');
