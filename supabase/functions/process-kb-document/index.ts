import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { createEmbeddings } from "../_shared/embeddings.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function sanitizeText(text: string): string {
  if (!text) return '';
  return text
    .replace(/[\uD800-\uDFFF]/g, '')
    .replace(/\0/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms);
    promise.then(
      (val) => { clearTimeout(timer); resolve(val); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

// Background processing function for chunking & embeddings
async function processChunksInBackground(
  supabaseUrl: string,
  supabaseKey: string,
  documentId: string,
  text: string,
  kbId: string
) {
  const supabase = createClient(supabaseUrl, supabaseKey);
  
  try {
    console.log('Background: Starting chunking for document:', documentId, 'text length:', text.length);
    
    const chunkSize = 3000;
    const overlapSize = 300;
    const chunks: { content: string; index: number }[] = [];
    
    let startIdx = 0;
    let chunkIndex = 0;
    
    while (startIdx < text.length) {
      const endIdx = Math.min(startIdx + chunkSize, text.length);
      const chunkContent = text.slice(startIdx, endIdx);
      
      if (chunkContent.trim().length > 0) {
        chunks.push({ content: chunkContent, index: chunkIndex++ });
      }
      
      startIdx = endIdx - overlapSize;
      if (endIdx >= text.length) break;
    }

    console.log(`Background: Created ${chunks.length} chunks`);

    // Delete existing chunks
    await supabase.from('knowledge_base_chunks').delete().eq('document_id', documentId);

    // Insert chunks in batches
    const batchSize = 100;
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      const chunkInserts = batch.map(chunk => ({
        kb_id: kbId,
        document_id: documentId,
        chunk_index: chunk.index,
        content: sanitizeText(chunk.content)
      }));

      const { error: insertError } = await supabase.from('knowledge_base_chunks').insert(chunkInserts);
      if (insertError) {
        throw new Error(`Failed to save chunks: ${insertError.message}`);
      }
      console.log(`Background: Inserted chunk batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(chunks.length / batchSize)}`);
    }

    // Generate embeddings (best-effort) — Lovable AI Gateway first, OpenAI fallback
    console.log('Background: Generating embeddings...');
    const hasEmbeddingProvider = !!(Deno.env.get('LOVABLE_API_KEY') || Deno.env.get('OPENAI_API_KEY'));
    if (hasEmbeddingProvider) {
      const { data: allChunks, error: chunksError } = await supabase
        .from('knowledge_base_chunks')
        .select('id, content')
        .eq('document_id', documentId)
        .order('chunk_index');

      if (!chunksError && allChunks) {
        const embeddingBatchSize = 20;
        for (let i = 0; i < allChunks.length; i += embeddingBatchSize) {
          const batch = allChunks.slice(i, i + embeddingBatchSize);
          try {
            const vectors = await withTimeout(
              createEmbeddings(batch.map(c => c.content)),
              60000,
              'Embedding generation'
            );

            for (let j = 0; j < vectors.length; j++) {
              await supabase.from('knowledge_base_chunks').update({ embedding: vectors[j] }).eq('id', batch[j].id);
            }
          } catch (embeddingError) {
            console.error(`Background: Embedding error at batch ${i}:`, embeddingError instanceof Error ? embeddingError.message : embeddingError);
          }
        }
        console.log('Background: Embeddings generated');
      }
    } else {

      console.warn('Background: no embedding provider configured, skipping embeddings');
    }

    // Update document status to completed
    await supabase
      .from('knowledge_base_documents')
      .update({ status: 'completed', chunk_count: chunks.length })
      .eq('id', documentId);

    console.log('Background: Document processing completed successfully');
  } catch (error) {
    console.error('Background: Error processing chunks:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to process chunks';
    await supabase
      .from('knowledge_base_documents')
      .update({ status: 'failed', error_message: errorMessage })
      .eq('id', documentId);
  }
}

// Background processing for large PDFs (>1.5MB) - handles download, AI extraction, chunking, embeddings
async function processLargePdfInBackground(
  supabaseUrl: string,
  supabaseKey: string,
  documentId: string,
  filePath: string,
  kbId: string
) {
  const supabase = createClient(supabaseUrl, supabaseKey);
  
  try {
    console.log('Background PDF: Starting processing for document:', documentId);
    
    // Download the file
    const { data: fileData, error: downloadError } = await supabase.storage
      .from('knowledge-base-docs')
      .download(filePath);
    
    if (downloadError || !fileData) {
      throw new Error('Failed to download PDF: ' + (downloadError?.message || 'No data'));
    }
    
    const arrayBuffer = await fileData.arrayBuffer();
    console.log('Background PDF: Downloaded, size:', Math.round(arrayBuffer.byteLength / 1024), 'KB');
    
    let text = '';
    
    // Use AI extraction with base64 (we have more time in background)
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    if (lovableApiKey) {
      console.log('Background PDF: Using AI extraction...');
      const uint8 = new Uint8Array(arrayBuffer);
      let binary = '';
      const cs = 8192;
      for (let i = 0; i < uint8.length; i += cs) {
        const chunk = uint8.subarray(i, Math.min(i + cs, uint8.length));
        binary += String.fromCharCode(...chunk);
      }
      const base64Data = btoa(binary);
      
      const resp = await withTimeout(
        fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${lovableApiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash',
            messages: [{ role: 'user', content: [
              { type: 'text', text: 'Extract ALL text from this PDF document completely. Include every paragraph, heading, chapter title, and body text. Provide the full verbatim transcription preserving paragraph structure. Do not summarize.' },
              { type: 'image_url', image_url: { url: `data:application/pdf;base64,${base64Data}` } }
            ]}],
            max_tokens: 64000, temperature: 0.0
          })
        }), 300000, 'AI PDF extraction'
      );
      
      if (resp.ok) {
        const result = await resp.json();
        text = result.choices?.[0]?.message?.content || '';
        console.log('Background PDF: AI extraction result length:', text.length);
      } else {
        const errBody = await resp.text();
        console.error('Background PDF: AI extraction failed:', resp.status, errBody.substring(0, 200));
      }
    }
    
    // Fallback: try unpdf (may work for some PDFs even if CPU-intensive)
    if (!text || text.trim().length < 50) {
      try {
        console.log('Background PDF: Trying unpdf fallback...');
        const { extractText } = await import('npm:unpdf@0.12.1');
        const result = await withTimeout(
          extractText(new Uint8Array(arrayBuffer)),
          120000,
          'PDF text extraction'
        );
        const unpdfText = Array.isArray(result.text) ? result.text.join('\n\n') : (result.text || '');
        if (unpdfText && unpdfText.trim().length > 50) {
          text = unpdfText;
          console.log('Background PDF: unpdf succeeded, length:', text.length);
        }
      } catch (e) {
        console.warn('Background PDF: unpdf failed:', e instanceof Error ? e.message : e);
      }
    }
    
    text = sanitizeText(text);
    
    if (!text || text.trim().length < 10) {
      throw new Error('No text could be extracted from the PDF. Try converting to DOCX or TXT format.');
    }
    
    // Save extracted text
    await supabase.from('knowledge_base_documents').update({ content: text }).eq('id', documentId);
    console.log('Background PDF: Text saved, length:', text.length);
    
    // Now do chunking & embeddings
    await processChunksInBackground(supabaseUrl, supabaseKey, documentId, text, kbId);
    
  } catch (error) {
    console.error('Background PDF: Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to process PDF';
    await supabase.from('knowledge_base_documents')
      .update({ status: 'failed', error_message: errorMessage })
      .eq('id', documentId);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  let documentId: string | null = null;

  try {
    const body = await req.json();
    documentId = body.documentId;
    const phase = body.phase || 'auto';

    if (!documentId) {
      throw new Error('Document ID is required');
    }

    const { data: doc, error: docError } = await supabase
      .from('knowledge_base_documents')
      .select('*')
      .eq('id', documentId)
      .single();

    if (docError || !doc) {
      throw new Error('Document not found');
    }

    // Ownership check: the document's knowledge base must belong to the caller
    const { data: ownerKb } = await supabase
      .from('knowledge_bases')
      .select('user_id')
      .eq('id', doc.kb_id)
      .maybeSingle();

    if (!ownerKb || ownerKb.user_id !== __auth.user.id) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Processing document:', doc.file_name, 'Phase:', phase, 'Type:', doc.mime_type);

    await supabase
      .from('knowledge_base_documents')
      .update({ status: 'processing' })
      .eq('id', documentId);

    let text = doc.content || '';
    const needsExtraction = phase === 'extract' || (phase === 'auto' && (!text || text.trim().length < 10));
    const needsChunking = phase === 'chunk' || phase === 'auto';

    // ===== PHASE 1: TEXT EXTRACTION =====
    if (needsExtraction) {
      console.log('Step 1: Extracting text content...');
      
      if (doc.file_path) {
        console.log('Downloading file from storage:', doc.file_path);
        
        const { data: fileData, error: downloadError } = await withTimeout(
          supabase.storage.from('knowledge-base-docs').download(doc.file_path),
          30000,
          'File download'
        );

        if (downloadError || !fileData) {
          throw new Error(`Failed to download file from storage: ${downloadError?.message || 'No data returned'}`);
        }

        const mimeType = doc.mime_type || '';
        const fileName = doc.file_name || '';
        
        // Plain text files
        if (mimeType.includes('text/') || fileName.endsWith('.txt') || fileName.endsWith('.md') || fileName.endsWith('.csv')) {
          text = await fileData.text();
          if (text.charCodeAt(0) === 0xFEFF) {
            text = text.substring(1);
          }
          text = sanitizeText(text);
          console.log('Extracted text from plain text file, length:', text.length);
          
        } else if (fileName.endsWith('.pdf')) {
          console.log('Processing PDF:', fileName);
          const arrayBuffer = await fileData.arrayBuffer();
          const pdfSizeKB = Math.round(arrayBuffer.byteLength / 1024);
          const pdfSizeMB = (arrayBuffer.byteLength / 1024 / 1024).toFixed(2);
          console.log(`PDF size: ${pdfSizeKB}KB (${pdfSizeMB}MB)`);
          
          const isSmallPdf = arrayBuffer.byteLength < 1.5 * 1024 * 1024; // < 1.5MB
          
          if (isSmallPdf) {
            // Small PDFs: try unpdf first (fast, CPU OK for small files)
            try {
              console.log('Trying unpdf extraction for small PDF...');
              const { extractText } = await import('npm:unpdf@0.12.1');
              const result = await withTimeout(
                extractText(new Uint8Array(arrayBuffer)),
                60000,
                'PDF text extraction'
              );
              const unpdfText = Array.isArray(result.text) ? result.text.join('\n\n') : (result.text || '');
              if (unpdfText && unpdfText.trim().length > 50) {
                text = unpdfText;
                console.log('unpdf extraction succeeded, length:', text.length);
              } else {
                console.warn('unpdf returned insufficient text, trying AI...');
              }
            } catch (unpdfError) {
              console.warn('unpdf extraction failed:', unpdfError instanceof Error ? unpdfError.message : unpdfError);
            }
            
            // Fallback to AI base64 for small PDFs
            if (!text || text.trim().length < 50) {
              const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
              if (lovableApiKey) {
                try {
                  console.log('Using AI base64 extraction for small PDF...');
                  const uint8 = new Uint8Array(arrayBuffer);
                  let binary = '';
                  const cs = 8192;
                  for (let i = 0; i < uint8.length; i += cs) {
                    const chunk = uint8.subarray(i, Math.min(i + cs, uint8.length));
                    binary += String.fromCharCode(...chunk);
                  }
                  const base64Data = btoa(binary);
                  
                  const resp = await withTimeout(
                    fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
                      method: 'POST',
                      headers: { 'Authorization': `Bearer ${lovableApiKey}`, 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        model: 'google/gemini-2.5-flash',
                        messages: [{ role: 'user', content: [
                          { type: 'text', text: 'Extract ALL text from this PDF document completely. Include every paragraph, heading, chapter title, and body text. Provide the full verbatim transcription preserving paragraph structure. Do not summarize.' },
                          { type: 'image_url', image_url: { url: `data:application/pdf;base64,${base64Data}` } }
                        ]}],
                        max_tokens: 64000, temperature: 0.0
                      })
                    }), 180000, 'AI PDF extraction'
                  );
                  
                  if (resp.ok) {
                    const result = await resp.json();
                    const aiText = result.choices?.[0]?.message?.content;
                    if (aiText && aiText.trim().length > 100) {
                      text = aiText;
                      console.log('AI extraction succeeded, length:', text.length);
                    }
                  } else {
                    console.error('AI extraction failed:', resp.status);
                  }
                } catch (aiErr) {
                  console.error('AI extraction error:', aiErr instanceof Error ? aiErr.message : aiErr);
                }
              }
            }
            
            if (!text || text.trim().length < 10) {
              throw new Error('No text could be extracted from the PDF. Try converting to DOCX or TXT format.');
            }
          } else {
            // Large PDFs (>= 1.5MB): process entirely in background to avoid timeout
            console.log('Large PDF detected, processing in background...');
            // @ts-ignore
            EdgeRuntime.waitUntil(
              processLargePdfInBackground(supabaseUrl, supabaseKey, documentId, doc.file_path, doc.kb_id)
            );
            
            return new Response(
              JSON.stringify({ success: true, message: 'Large PDF processing started in background', documentId }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
          
          console.log('Successfully processed PDF, final text length:', text.length);
          
        } else if (fileName.endsWith('.docx')) {
          console.log('Processing DOCX:', fileName);
          try {
            const arrayBuffer = await fileData.arrayBuffer();
            const uint8Array = new Uint8Array(arrayBuffer);
            const JSZip = (await import('https://esm.sh/jszip@3.10.1')).default;
            const zip = await withTimeout(JSZip.loadAsync(uint8Array), 30000, 'DOCX unzip');
            const documentXml = await zip.file('word/document.xml')?.async('string');
            if (!documentXml) throw new Error('Could not find document.xml in DOCX file');
            text = documentXml.replace(/<w:t[^>]*>/g, '').replace(/<\/w:t>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            console.log('Extracted DOCX text, length:', text.length);
          } catch (error) {
            throw new Error(`DOCX parsing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
          
        } else if (fileName.endsWith('.doc')) {
          console.log('Processing DOC (legacy):', fileName);
          try {
            const arrayBuffer = await fileData.arrayBuffer();
            const decoder = new TextDecoder('utf-8', { fatal: false });
            const rawText = decoder.decode(new Uint8Array(arrayBuffer));
            text = rawText.replace(/[\x00-\x1F\x7F-\x9F]/g, ' ').replace(/\s+/g, ' ').trim();
            if (text.length < 50) throw new Error('DOC format has limited support. Please convert to DOCX or PDF.');
          } catch (error) {
            throw new Error(`DOC parsing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }

        } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
          console.log('Processing Excel:', fileName);
          try {
            const arrayBuffer = await fileData.arrayBuffer();
            const uint8Array = new Uint8Array(arrayBuffer);
            if (fileName.endsWith('.xlsx')) {
              const JSZip = (await import('https://esm.sh/jszip@3.10.1')).default;
              const zip = await JSZip.loadAsync(uint8Array);
              const sharedStrings = await zip.file('xl/sharedStrings.xml')?.async('string');
              const sheets: string[] = [];
              if (sharedStrings) {
                const matches = sharedStrings.match(/<t[^>]*>([^<]+)<\/t>/g);
                if (matches) sheets.push(...matches.map(m => m.replace(/<\/?t[^>]*>/g, '')));
              }
              const sheet1 = await zip.file('xl/worksheets/sheet1.xml')?.async('string');
              if (sheet1) {
                const cellValues = sheet1.match(/<v>([^<]+)<\/v>/g);
                if (cellValues) sheets.push(...cellValues.map(m => m.replace(/<\/?v>/g, '')));
              }
              text = sheets.join(' ').trim();
            } else {
              const decoder = new TextDecoder('utf-8', { fatal: false });
              text = decoder.decode(uint8Array).replace(/[\x00-\x1F\x7F-\x9F]/g, ' ').replace(/\s+/g, ' ').trim();
            }
            if (!text || text.length < 10) throw new Error('Could not extract text from Excel file. Try exporting as CSV.');
          } catch (error) {
            throw new Error(`Excel parsing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
          }

        } else {
          const decoder = new TextDecoder('utf-8', { fatal: false });
          const arrayBuffer = await fileData.arrayBuffer();
          text = decoder.decode(new Uint8Array(arrayBuffer));
          text = text.replace(/[\x00-\x1F\x7F-\x9F]/g, ' ').replace(/\s+/g, ' ').trim();
        }
      } else if (!text || text.trim().length === 0) {
        throw new Error('No file path or content available for processing');
      }

      if (!text || text.trim().length === 0) {
        throw new Error('No text content could be extracted from the file');
      }

      text = sanitizeText(text);
      if (!text || text.trim().length === 0) {
        throw new Error('No valid text content after sanitization');
      }

      // Save extracted text IMMEDIATELY
      console.log('Saving extracted text to database, length:', text.length);
      const { error: saveError } = await supabase
        .from('knowledge_base_documents')
        .update({ content: text })
        .eq('id', documentId);
      
      if (saveError) {
        console.error('Failed to save text:', saveError.message);
        throw new Error('Failed to save extracted text: ' + saveError.message);
      }
      console.log('Text saved successfully');
    }

    // ===== PHASE 2: CHUNKING & EMBEDDINGS (background) =====
    if (needsChunking) {
      // Re-read content if we're in chunk-only phase
      if (phase === 'chunk' && (!text || text.trim().length < 10)) {
        const { data: freshDoc } = await supabase
          .from('knowledge_base_documents')
          .select('content, kb_id')
          .eq('id', documentId)
          .single();
        text = freshDoc?.content || '';
      }

      if (!text || text.trim().length < 10) {
        throw new Error('No text content available for chunking');
      }

      // Use EdgeRuntime.waitUntil for background processing
      console.log('Starting chunking in background via waitUntil...');
      // @ts-ignore - EdgeRuntime is available in Supabase Edge Functions
      EdgeRuntime.waitUntil(
        processChunksInBackground(supabaseUrl, supabaseKey, documentId, text, doc.kb_id)
      );

      return new Response(
        JSON.stringify({ success: true, message: 'Text extracted, chunking started in background', documentId, textLength: text.length }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Document processed successfully', documentId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error: unknown) {
    console.error('Error processing document:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to process document';
    
    if (documentId) {
      try {
        await supabase
          .from('knowledge_base_documents')
          .update({ 
            status: 'failed',
            error_message: errorMessage
          })
          .eq('id', documentId);
      } catch (updateErr) {
        console.error('Failed to update document status:', updateErr);
      }
    }
    
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
