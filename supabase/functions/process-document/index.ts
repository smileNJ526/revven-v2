import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function sanitizeText(text: string): string {
  if (!text) return '';

  // Preserve line breaks and structure (critical for resumes, lists, tables).
  return text
    .replace(/[\uD800-\uDFFF]/g, '')
    .replace(/\0/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/\uFEFF/g, '')
    .replace(/[^\x20-\x7E\n\r\t\u00A0-\uD7FF\uE000-\uFFFD]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, code) => String.fromCharCode(parseInt(code, 16)));
}

export function docxXmlToText(documentXml: string): string {
  return decodeXmlEntities(documentXml
    .replace(/<w:tab\b[^>]*\/>/g, '\t')
    .replace(/<w:br\b[^>]*\/>/g, '\n')
    .replace(/<\/w:tc>/g, '\t')
    .replace(/<\/w:tr>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:t[^>]*>/g, '')
    .replace(/<\/w:t>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim());
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { filePath } = await req.json();
    
    if (!filePath) {
      throw new Error('File path is required');
    }

    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Required environment variables not configured');
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) throw new Error('No authorization header');

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) throw new Error('Unauthorized');

    // Prevent IDOR: filePath must be inside the caller's own folder
    const expectedPrefix = `${user.id}/`;
    if (typeof filePath !== 'string' || !filePath.startsWith(expectedPrefix) || filePath.includes('..')) {
      return new Response(
        JSON.stringify({ error: 'Access denied' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Processing document:', filePath);

    const { data: fileData, error: downloadError } = await supabase.storage
      .from('chat-documents')
      .download(filePath);

    if (downloadError) throw downloadError;

    const fileExtension = filePath.split('.').pop()?.toLowerCase();
    const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'heic', 'heif', 'bmp', 'tiff'];
    let extractedText = '';

    // Safety net: if an image somehow reaches this endpoint (e.g. an older client
    // build that routed all uploads through process-document), do NOT call
    // fileData.text() on the binary — it produces garbled "raw encoding" that the
    // model then complains it cannot read. Run OCR via Gemini vision instead, and
    // fall back to a clear instruction message if the key is unavailable.
    if (fileExtension && IMAGE_EXTS.includes(fileExtension)) {
      const fileName = filePath.split('/').pop() || 'image';
      const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

      if (!LOVABLE_API_KEY) {
        extractedText = `[Image file: ${fileName}]\n\nThis is an image attachment. Please re-attach it using the image button (or try again) so the assistant can see it directly.`;
      } else {
        try {
          const arrayBuffer = await fileData.arrayBuffer();
          const base64Data = btoa(
            new Uint8Array(arrayBuffer).reduce((acc, byte) => acc + String.fromCharCode(byte), '')
          );
          const mimeType = fileExtension === 'png' ? 'image/png'
            : fileExtension === 'gif' ? 'image/gif'
            : fileExtension === 'webp' ? 'image/webp'
            : 'image/jpeg';

          console.log(`Extracting text from image via vision (${fileName}, ${mimeType})...`);

          const visionResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${LOVABLE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'google/gemini-2.5-pro',
              temperature: 0,
              messages: [
                {
                  role: 'system',
                  content: 'You are an OCR and image description engine. First transcribe ALL visible text in the image verbatim (preserve line breaks, numbers, dates, names). Then, on a new line under "IMAGE DESCRIPTION:", give a concise objective description of the non-text visual content (people, objects, layout, colors, context). Do not summarize the text or invent content that is not visible.'
                },
                {
                  role: 'user',
                  content: [
                    { type: 'text', text: 'Transcribe the text and describe this image.' },
                    { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Data}` } }
                  ]
                }
              ],
              max_tokens: 4000
            })
          });

          if (!visionResponse.ok) {
            const errText = await visionResponse.text();
            console.error('Image vision error:', visionResponse.status, errText);
            extractedText = `[Image file: ${fileName}]\n\nCould not read this image automatically. Please re-attach it using the image button so the assistant can view it directly.`;
          } else {
            const visionData = await visionResponse.json();
            const content = visionData.choices?.[0]?.message?.content || '';
            extractedText = content
              ? `[Image: ${fileName}]\n\n${content}`
              : `[Image file: ${fileName}]\n\nNo text or content could be extracted. Please re-attach using the image button.`;
          }
        } catch (imgErr) {
          console.error('Image processing error:', imgErr);
          extractedText = `[Image file: ${filePath.split('/').pop()}]\n\nCould not process this image. Please re-attach it using the image button so the assistant can view it directly.`;
        }
      }

      extractedText = sanitizeText(extractedText);
    } else if (fileExtension === 'pdf') {
      const arrayBuffer = await fileData.arrayBuffer();
      const fileSizeBytes = arrayBuffer.byteLength;
      const fileSizeMB = (fileSizeBytes / 1024 / 1024).toFixed(2);
      const LARGE_PDF_THRESHOLD = 1.5 * 1024 * 1024; // 1.5MB
      const MAX_AI_PDF_BYTES = 8 * 1024 * 1024; // hard cap on what we'll send to vision

      console.log(`Processing PDF (${fileSizeMB}MB, ${fileSizeBytes} bytes)`);

      const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

      const extractWithAI = async (ab: ArrayBuffer): Promise<string> => {
        if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY not configured for AI extraction');
        if (ab.byteLength > MAX_AI_PDF_BYTES) {
          throw new Error(`PDF too large for AI extraction (${(ab.byteLength / 1024 / 1024).toFixed(1)}MB > 8MB).`);
        }

        console.log('Extracting text via AI vision (verbatim mode)...');
        const base64Data = btoa(
          new Uint8Array(ab).reduce((data, byte) => data + String.fromCharCode(byte), '')
        );

        const visionResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-pro',
            temperature: 0,
            messages: [
              {
                role: 'system',
                content: 'You are an OCR/transcription engine. Output ONLY the literal text that appears in the document, exactly as written. Do NOT summarize, paraphrase, infer, correct, complete, or invent any content. Preserve line breaks, bullet markers, dates, numbers, names, and section headings verbatim. If a region is unreadable, output [unreadable] in its place. Do not add commentary, headings, or explanations of your own.'
              },
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: 'Transcribe every page of this PDF verbatim. Preserve original line breaks and section order. Do not invent, summarize, or fill in missing content.'
                  },
                  {
                    type: 'image_url',
                    image_url: { url: `data:application/pdf;base64,${base64Data}` }
                  }
                ]
              }
            ],
            max_tokens: 32000
          })
        });

        if (!visionResponse.ok) {
          const errText = await visionResponse.text();
          console.error('AI vision error:', visionResponse.status, errText);
          throw new Error(`AI vision extraction failed (${visionResponse.status})`);
        }

        const visionData = await visionResponse.json();
        return visionData.choices?.[0]?.message?.content || '';
      };

      const tryLocalExtraction = async (ab: ArrayBuffer, timeoutMs: number): Promise<string> => {
        try {
          return await Promise.race([
            (async () => {
              const { extractText } = await import('https://esm.sh/unpdf@0.11.0');
              const result = await extractText(new Uint8Array(ab));
              return Array.isArray(result.text) ? result.text.join('\n\n') : result.text;
            })(),
            new Promise<string>((_, reject) =>
              setTimeout(() => reject(new Error(`unpdf timeout after ${timeoutMs}ms`)), timeoutMs)
            )
          ]) || '';
        } catch (e) {
          console.warn('Local PDF extraction failed:', e);
          return '';
        }
      };

      try {
        // ALWAYS try local extraction first — it's lossless for text-based PDFs
        // (e.g., resumes exported from Word/Pages/Google Docs) and avoids any
        // chance of an AI transcription hallucinating names, dates, or numbers.
        const localTimeout = fileSizeBytes >= LARGE_PDF_THRESHOLD ? 30000 : 15000;
        let localText = await tryLocalExtraction(arrayBuffer, localTimeout);

        // Consider local extraction successful if we got a reasonable amount of text.
        // A typical 1-page resume yields >800 chars; we require >200 chars OR a
        // density of >10 chars per KB to avoid false positives on image-only PDFs.
        const looksUsable =
          localText.trim().length > 200 ||
          localText.trim().length > Math.max(50, fileSizeBytes / 1024 * 0.5);

        if (looksUsable) {
          extractedText = localText;
          console.log(`Used local PDF extraction (${extractedText.length} chars)`);
        } else {
          console.log(`Local extraction yielded ${localText.trim().length} chars, falling back to AI vision...`);
          try {
            extractedText = await extractWithAI(arrayBuffer);
          } catch (aiErr) {
            console.error('AI vision fallback failed:', aiErr);
            extractedText = localText; // keep whatever local got, even if small
          }

          if (!extractedText || extractedText.trim().length === 0) {
            extractedText = `[Image-based PDF Document: ${filePath.split('/').pop()}]\n\nThis PDF appears to contain images rather than selectable text. For best accuracy with resumes or text documents, please upload the original DOCX or a text-based PDF (exported, not scanned).`;
          }
        }

        extractedText = sanitizeText(extractedText);
        console.log('Successfully processed PDF, extracted text length:', extractedText.length);
      } catch (error) {
        console.error('PDF processing error:', error);
        throw new Error(`Failed to process PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    } else if (fileExtension === 'docx') {
      console.log('Processing DOCX with JSZip');
      try {
        const arrayBuffer = await fileData.arrayBuffer();
        const uint8Array = new Uint8Array(arrayBuffer);
        
        const JSZip = (await import('https://esm.sh/jszip@3.10.1')).default;
        const zip = await JSZip.loadAsync(uint8Array);
        
        const documentXml = await zip.file('word/document.xml')?.async('string');
        
        if (!documentXml) {
          throw new Error('Could not find document.xml in DOCX file');
        }
        
        // Preserve resume/document structure. Collapsing DOCX XML into one line
        // causes jobs, bullets, dates, and sections to bleed together.
        extractedText = docxXmlToText(documentXml);
        
        if (!extractedText || extractedText.trim().length === 0) {
          throw new Error('No text extracted from DOCX');
        }
        
        extractedText = sanitizeText(extractedText);
        console.log('Successfully parsed DOCX, extracted text length:', extractedText.length);
      } catch (error) {
        console.error('DOCX parsing error:', error);
        throw new Error(`Failed to parse DOCX: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    } else if (fileExtension === 'xlsx') {
      console.log('Processing XLSX with SheetJS');
      try {
        const arrayBuffer = await fileData.arrayBuffer();
        const m: any = await import('https://esm.sh/xlsx@0.18.5?target=deno');
        const XLSX: any = m?.default?.XLSX ?? m?.XLSX ?? m?.default ?? m;

        if (!XLSX || typeof XLSX.read !== 'function' || !XLSX.utils?.sheet_to_json) {
          console.log('XLSX import keys:', Object.keys(m ?? {}));
          console.log('XLSX resolved keys:', Object.keys(XLSX ?? {}));
          throw new Error('Excel parser failed to load in backend runtime');
        }

        const workbook = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
        
        const summaryParts: string[] = [];
        
        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName];
          const jsonData: any[] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
          
          if (jsonData.length === 0) continue;
          
          const headers = jsonData[0] as string[];
          const dataRows = jsonData.slice(1).filter((row: any[]) => row.some((cell: any) => cell !== ''));
          const totalRows = dataRows.length;
          
          let sheetSummary = `\n=== Sheet: ${sheetName} ===\n`;
          sheetSummary += `Total Rows: ${totalRows} | Columns: ${headers.length}\n\n`;
          
          // Column headers
          sheetSummary += `COLUMNS:\n`;
          headers.forEach((h, i) => {
            sheetSummary += `  ${i + 1}. ${h || `(Column ${i + 1})`}\n`;
          });
          
          // Sample data: first 10 rows
          const sampleSize = Math.min(10, totalRows);
          if (sampleSize > 0) {
            sheetSummary += `\nFIRST ${sampleSize} ROWS:\n`;
            for (let i = 0; i < sampleSize; i++) {
              const row = dataRows[i];
              sheetSummary += `Row ${i + 1}: `;
              const rowData = headers.map((h, idx) => `${h || `Col${idx + 1}`}: ${row[idx] ?? ''}`).join(' | ');
              sheetSummary += rowData + '\n';
            }
          }
          
          // Last 5 rows if there are more than 15 rows
          if (totalRows > 15) {
            sheetSummary += `\nLAST 5 ROWS:\n`;
            for (let i = totalRows - 5; i < totalRows; i++) {
              const row = dataRows[i];
              sheetSummary += `Row ${i + 1}: `;
              const rowData = headers.map((h, idx) => `${h || `Col${idx + 1}`}: ${row[idx] ?? ''}`).join(' | ');
              sheetSummary += rowData + '\n';
            }
          }
          
          // Column statistics for numeric columns
          const numericStats: string[] = [];
          headers.forEach((header, colIdx) => {
            const values = dataRows.map((row: any[]) => row[colIdx]).filter((v: any) => typeof v === 'number' || (typeof v === 'string' && !isNaN(parseFloat(v))));
            if (values.length > totalRows * 0.5) {
              const nums = values.map((v: any) => parseFloat(v));
              const sum = nums.reduce((a: number, b: number) => a + b, 0);
              const avg = sum / nums.length;
              const min = Math.min(...nums);
              const max = Math.max(...nums);
              numericStats.push(`  ${header || `Column ${colIdx + 1}`}: Min=${min.toFixed(2)}, Max=${max.toFixed(2)}, Avg=${avg.toFixed(2)}, Sum=${sum.toFixed(2)}`);
            }
          });
          
          if (numericStats.length > 0) {
            sheetSummary += `\nNUMERIC COLUMN STATS:\n${numericStats.join('\n')}\n`;
          }
          
          // Full data for smaller files, summary note for larger ones
          if (totalRows <= 100) {
            sheetSummary += `\nCOMPLETE DATA (${totalRows} rows):\n`;
            const csv = XLSX.utils.sheet_to_csv(sheet);
            sheetSummary += csv;
          } else {
            sheetSummary += `\nThis sheet has ${totalRows} total rows. Summary shows first 10 and last 5 rows with column statistics. Ask me to analyze specific columns, calculate totals, find patterns, or search for specific values.\n`;
          }
          
          summaryParts.push(sheetSummary);
        }
        
        extractedText = `EXCEL FILE SUMMARY\n${'='.repeat(50)}` + summaryParts.join('\n');
        
        if (!extractedText || extractedText.trim().length === 0) {
          throw new Error('No data extracted from Excel file');
        }
        
        extractedText = sanitizeText(extractedText);
        console.log('Successfully parsed XLSX, extracted text length:', extractedText.length);
      } catch (error) {
        console.error('XLSX parsing error:', error);
        throw new Error(`Failed to parse Excel file: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    } else if (['doc', 'xls', 'pptx', 'ppt'].includes(fileExtension || '')) {
      extractedText = `[Document: ${filePath.split('/').pop()}]\nFile type: ${fileExtension?.toUpperCase()}\n\nNote: Legacy Office formats (DOC, XLS, PPT) are not yet supported. Please convert to DOCX, XLSX, or PPTX format.`;
    } else {
      extractedText = await fileData.text();
      
      if (extractedText.charCodeAt(0) === 0xFEFF) {
        extractedText = extractedText.substring(1);
      }
      
      extractedText = sanitizeText(extractedText);
      
      if (!extractedText || extractedText.trim().length === 0) {
        throw new Error('Text file appears to be empty or contains only invalid characters');
      }
    }

    console.log('Document processed successfully');

    return new Response(
      JSON.stringify({ 
        text: extractedText,
        fileName: filePath.split('/').pop(),
        fileType: fileExtension
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in process-document:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Document processing failed'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
