UPDATE storage.buckets 
SET allowed_mime_types = array_append(allowed_mime_types, 'application/octet-stream')
WHERE id = 'knowledge-base-docs' 
AND NOT ('application/octet-stream' = ANY(allowed_mime_types));