# Knowledge Base Testing Guide

## Overview
This guide walks through how to create, configure, and stress test the Knowledge Base feature in the application.

---

## 1. Creating a Knowledge Base

### Steps:
1. Navigate to **Knowledge Bases** page (from the main navigation)
2. Click **"Create Knowledge Base"** button
3. Fill in the required information:
   - **Name**: Give your KB a descriptive name (e.g., "Product Documentation", "Support Articles")
   - **Description**: Brief description of the KB's purpose
   - **Color**: Choose a color for easy identification
   - **Sharing**: Toggle if you want to share this KB across your workspace
4. Click **"Create"** to save

### Expected Result:
- New KB appears in your list
- KB card shows name, description, and document count (initially 0)

---

## 2. Uploading Documents to Knowledge Base

### Supported File Types:
- **Text files**: `.txt`, `.md`
- **Documents**: `.pdf`, `.docx`, `.doc`
- **Data files**: `.json`

### File Size Limits:
- Maximum file size: **20MB per file**
- Maximum files per upload: **10 files**

### Steps:
1. Click on your Knowledge Base card to open details
2. Switch to the **"Upload"** tab
3. Click **"Choose files"** or drag and drop files
4. Wait for processing to complete

### Processing Status:
- **Pending**: File uploaded, waiting to be processed
- **Processing**: Currently extracting text and generating embeddings
- **Completed**: Successfully processed and ready to use
- **Failed**: Processing error occurred (check error message)

### What Happens During Processing:
1. File is uploaded to secure storage
2. Text content is extracted from the document
3. Content is chunked into smaller segments (with overlap for context)
4. Embeddings are generated for each chunk using OpenAI
5. Chunks and embeddings are stored in the database

---

## 3. Using Knowledge Base in Chat

### Steps:
1. Navigate to the **Chat** page
2. Look for the **KB Selector** dropdown (top of chat interface)
3. Select your Knowledge Base from the dropdown
4. Start asking questions related to your uploaded documents

### How It Works:
- Your messages are converted to embeddings
- System searches for relevant chunks in the KB using vector similarity
- Top matching chunks are included as context in the AI prompt
- AI responds using both the KB context and its general knowledge

### Tips:
- Ask specific questions about content in your documents
- Reference specific topics or sections
- The more relevant content in your KB, the better the responses

---

## 4. Combining File Upload + Knowledge Base

### Steps:
1. Select a Knowledge Base using the dropdown
2. Upload a file using the paperclip icon in the chat input
3. Send a message asking about BOTH the uploaded file AND the KB content

### Expected Behavior:
- File is processed and its content is available in the conversation
- KB content is also searched and included
- AI has context from both sources

### Known Issues:
- If the chat-completion function returns undefined message, title generation may fail
- This occurs when both KB and file upload are used together

---

## 5. Stress Testing Scenarios

### Test Case 1: Large Document Upload
**Objective**: Test processing of large PDF files
- Upload a multi-page PDF (10+ pages)
- Monitor processing time
- Check if all pages are processed correctly
- Verify chunks are created properly

**Expected Results**:
- Status updates from "pending" → "processing" → "completed"
- Processing time: ~30-60 seconds for 10-page PDF
- Multiple chunks created (visible in database)

### Test Case 2: Multiple Documents
**Objective**: Test KB with multiple related documents
- Upload 5-10 documents to the same KB
- Ask questions that require information from multiple documents
- Verify cross-document retrieval works

**Expected Results**:
- All documents processed successfully
- KB searches return chunks from relevant documents
- AI synthesizes information from multiple sources

### Test Case 3: Different File Types
**Objective**: Test various supported file formats
- Upload: `.txt`, `.md`, `.pdf`, `.docx`, `.json`
- Verify each type is processed correctly
- Check extracted content quality

**Expected Results**:
- All file types process without errors
- Text extraction is accurate for each format
- PDFs with images/tables extract text properly

### Test Case 4: Edge Cases
**Objective**: Test error handling and limits

**File Size Limit Test**:
- Try uploading a file > 20MB
- Expected: Error message "File size must be less than 20MB"

**Unsupported File Type Test**:
- Try uploading `.exe`, `.zip`, or other unsupported formats
- Expected: Error message about unsupported file type

**No KB Selected Test**:
- Upload file without selecting a KB in chat
- Expected: File still processes, but KB search doesn't happen

**Empty Document Test**:
- Upload an empty or very short document
- Expected: Processes but may create few/no chunks

### Test Case 5: Concurrent Uploads
**Objective**: Test system under load
- Upload multiple files simultaneously to different KBs
- Monitor processing queue
- Check for race conditions or failures

**Expected Results**:
- All files eventually process
- No database conflicts
- Processing happens in order or parallel based on resources

### Test Case 6: Chat Integration Stress Test
**Objective**: Test KB search performance in chat
- Create a KB with 20+ documents
- Send rapid-fire questions (5-10 in quick succession)
- Monitor response times and accuracy

**Expected Results**:
- All queries return relevant context
- No timeout errors
- Response quality remains consistent

---

## 6. Monitoring and Debugging

### Check Document Status
1. Go to Knowledge Base details
2. View "Documents" tab
3. Look at status column for each document
4. If "Failed", hover/click for error message

### Check Edge Function Logs
1. Open Lovable Cloud backend
2. Navigate to Edge Functions
3. Select `process-kb-document` function
4. View logs for processing details and errors

### Check Database
1. Open Lovable Cloud backend
2. Navigate to Database → Tables
3. Inspect tables:
   - `knowledge_base_documents`: Document metadata and status
   - `knowledge_base_chunks`: Extracted content chunks
   - Check `chunk_count` matches expected number of segments

### Common Errors

**Error: "File size must be less than 20MB"**
- Solution: Split large files into smaller documents

**Error: "Unsupported file type"**
- Solution: Convert to supported format (.txt, .md, .pdf, .docx, .json)

**Status stuck on "Processing"**
- Check edge function logs for errors
- Processing timeout is possible for very large files
- May need to retry upload

**Empty/No results when searching KB**
- Verify documents are in "completed" status
- Check if chunks were created in database
- Ensure embeddings were generated successfully

**Title generation error in chat**
- Known issue when KB + file upload used together
- Error occurs in `generateConversationTitle` function
- Temporary: Avoid using both simultaneously

---

## 7. Performance Benchmarks

### Expected Processing Times:
- Small text file (< 1MB): 5-10 seconds
- Medium PDF (5-10 pages): 20-40 seconds
- Large PDF (20+ pages): 60-90 seconds
- Very large PDF (50+ pages): 2-3 minutes

### Chunk Creation:
- Chunk size: ~500-1000 characters per chunk
- Overlap: ~100-200 characters between chunks
- 1-page PDF: ~2-5 chunks
- 10-page PDF: ~20-50 chunks
- 100-page PDF: ~200-500 chunks

### Search Performance:
- Vector similarity search: < 500ms
- Typical chat response (with KB): 2-5 seconds
- Response time increases with KB size (more chunks to search)

---

## 8. Test Data Files

### Available Test Files in `test-kb-documents/`:
- `sample-small.pdf`: Small test PDF for quick tests
- `sample-multipage.pdf`: Multi-page PDF for processing tests
- `short-document.txt`: Minimal text file
- `long-document.md`: Longer markdown document
- `technical-guide.txt`: Technical content for accuracy tests
- `sample-markdown.md`: Markdown formatting test

### Creating Your Own Test Files:
- Use realistic content that matches your use case
- Include variety: technical docs, FAQs, guides, articles
- Test with actual user documents when possible

---

## 9. Reporting Issues

When reporting issues, include:
1. **Steps to reproduce**: Exact sequence of actions
2. **File details**: Size, type, name of uploaded file
3. **Expected vs actual behavior**: What should happen vs what happened
4. **Error messages**: Full error text from UI or logs
5. **Screenshots**: If UI issues are present
6. **Edge function logs**: Copy relevant error logs from backend
7. **Database state**: Status of document in database

---

## 10. Next Steps After Testing

Once stress testing is complete:
- Document any performance bottlenecks discovered
- Note any file types or sizes that cause issues
- Record typical processing times for different document sizes
- Identify any edge cases that need additional handling
- Create list of improvements or optimizations needed

---

## Appendix: Quick Reference Commands

### Check Document Processing Status (SQL):
```sql
SELECT 
  file_name,
  status,
  chunk_count,
  error_message,
  created_at,
  updated_at
FROM knowledge_base_documents
WHERE kb_id = 'your-kb-id'
ORDER BY created_at DESC;
```

### Check Chunks Created (SQL):
```sql
SELECT 
  d.file_name,
  COUNT(c.id) as chunk_count,
  d.chunk_count as expected_chunks
FROM knowledge_base_chunks c
JOIN knowledge_base_documents d ON c.document_id = d.id
WHERE c.kb_id = 'your-kb-id'
GROUP BY d.file_name, d.chunk_count;
```

### Find Failed Uploads (SQL):
```sql
SELECT 
  file_name,
  status,
  error_message,
  created_at
FROM knowledge_base_documents
WHERE status = 'failed'
ORDER BY created_at DESC;
```
