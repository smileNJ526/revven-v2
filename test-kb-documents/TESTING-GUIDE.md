# Knowledge Base Document Processing - Testing Guide

## Overview
This guide helps you test all document processing scenarios for the knowledge base system.

## Test Files Created

### 1. Text Files (.txt)
- ✅ **sample-text-file.txt** - Knowledge base systems overview (~800 words)
- ✅ **technical-guide.txt** - Database design guide (~2,500 words)
- ✅ **short-document.txt** - Minimal content test (~50 words)

### 2. Markdown Files (.md)
- ✅ **sample-markdown.md** - AI/ML guide with formatting (~600 words)
- ✅ **long-document.md** - Comprehensive web dev guide (~3,500 words)

### 3. Binary Files (Need to Create)
You need to create these manually:

#### PDF Files
**Option A: Convert existing files**
1. Open any .txt or .md file
2. Print to PDF or use online converter:
   - https://www.ilovepdf.com/
   - https://smallpdf.com/
   - Built-in "Save as PDF" in browsers

**Option B: Download sample PDFs**
- W3C Sample: https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf
- Create your own using Google Docs → File → Download → PDF

#### DOCX Files
**Option A: Convert markdown to Word**
1. Open `sample-markdown.md` in Microsoft Word or Google Docs
2. Save as .docx format

**Option B: Create new document**
1. Write some text in Word/Google Docs
2. Include:
   - Headings
   - Bullet points
   - Tables
   - Bold/italic text
3. Save as .docx

---

## Test Scenarios

### Scenario 1: Small Text File
**File**: `short-document.txt`
**Expected Results**:
- ✅ Status: "completed"
- ✅ Chunks: 1 chunk
- ✅ Processing time: < 5 seconds
- ✅ Content extracted correctly

### Scenario 2: Medium Text File
**File**: `sample-text-file.txt`
**Expected Results**:
- ✅ Status: "completed"
- ✅ Chunks: 2-3 chunks
- ✅ Processing time: < 10 seconds
- ✅ All sections extracted

### Scenario 3: Large Text File
**File**: `technical-guide.txt`
**Expected Results**:
- ✅ Status: "completed"
- ✅ Chunks: 5-7 chunks
- ✅ Processing time: < 15 seconds
- ✅ Structure preserved

### Scenario 4: Markdown with Formatting
**File**: `sample-markdown.md`
**Expected Results**:
- ✅ Status: "completed"
- ✅ Chunks: 2-3 chunks
- ✅ Code blocks extracted
- ✅ Tables converted to text
- ✅ Links preserved

### Scenario 5: Large Markdown Document
**File**: `long-document.md`
**Expected Results**:
- ✅ Status: "completed"
- ✅ Chunks: 8-12 chunks
- ✅ All sections extracted
- ✅ Headings preserved
- ✅ Processing time: < 20 seconds

### Scenario 6: PDF Document
**File**: Your created PDF
**Expected Results**:
- ✅ Status: "completed"
- ✅ Text extracted via unpdf
- ✅ Chunks created properly
- ✅ No encoding errors
- ✅ Processing time varies by size

### Scenario 7: DOCX Document
**File**: Your created DOCX
**Expected Results**:
- ✅ Status: "completed"
- ✅ Text extracted correctly
- ✅ Formatting converted
- ✅ Tables and lists handled
- ✅ Processing time: < 30 seconds

### Scenario 8: Multiple Files at Once
**Files**: Upload 3-5 different file types
**Expected Results**:
- ✅ All files processed
- ✅ No interference between files
- ✅ Parallel processing works
- ✅ Each file has correct chunks

### Scenario 9: File Size Limits
**Test**: Try uploading very large file (>10MB)
**Expected Results**:
- ⚠️ Should process if under 5GB storage limit
- ⚠️ May take longer for large files
- ✅ Progress indicator updates

### Scenario 10: Edge Cases
**Test Various Issues**:
- Empty file
- File with only special characters
- File with non-English text
- File with emojis
- Corrupted file

---

## Testing Procedure

### Step 1: Navigate to Knowledge Base
1. Go to the Knowledge Bases page
2. Select or create a knowledge base
3. Click "Upload Documents"

### Step 2: Upload Test File
1. Select one of the test files
2. Click upload
3. Observe upload progress

### Step 3: Monitor Processing
1. Check document status in the list
2. Status should change: `pending` → `processing` → `completed`
3. Note any errors in edge function logs

### Step 4: Verify Results
1. Click "View" on the processed document
2. Check chunks are created
3. Verify content is correct
4. Ensure no text corruption

### Step 5: Test Search
1. Try searching for content from the document
2. Verify relevant chunks are returned
3. Check similarity scores

---

## Debugging Failed Tests

### Document Status: "failed"
**Check**:
1. Edge function logs (process-kb-document)
2. Error message in document record
3. File format compatibility
4. File corruption

### No Chunks Created
**Check**:
1. Document content (is it empty?)
2. Embedding generation errors
3. OpenAI API key configured
4. Generate-embedding function logs

### Text Extraction Issues
**PDF Problems**:
- Scanned images without OCR
- Password-protected PDFs
- Corrupted files

**DOCX Problems**:
- Unsupported Word version
- Embedded objects
- Complex formatting

### Processing Timeout
**Solutions**:
- Check file size
- Verify OpenAI API quota
- Monitor edge function CPU limits
- Check for large embedded images

---

## Success Criteria

A successful test should show:
- ✅ Document status: "completed"
- ✅ Chunk count > 0
- ✅ Each chunk has content
- ✅ Embeddings generated
- ✅ Content searchable
- ✅ No errors in logs
- ✅ Processing time reasonable

---

## Logging and Monitoring

### What to Monitor
1. **Edge Function Logs**:
   - Processing steps
   - Text extraction success
   - Chunking information
   - Embedding generation
   - Error messages

2. **Database Records**:
   - `knowledge_base_documents` table
   - `knowledge_base_chunks` table
   - Document status
   - Chunk count

3. **Performance Metrics**:
   - Upload time
   - Processing time
   - Chunk generation time
   - Total time to completion

### Common Log Messages
```
✅ Good:
- "Processing document: [id]"
- "Successfully parsed [type], extracted text length: [number]"
- "Created [number] chunks"
- "Document processed successfully"

⚠️ Warnings:
- "No text extracted from [file]"
- "PDF metadata - pages: 0"

❌ Errors:
- "PDF parsing error"
- "Failed to process document"
- "Error downloading file"
```

---

## Report Template

After testing, document your results:

```
Test Date: ___________
Tester: ___________

File Type: ___________
File Name: ___________
File Size: ___________

Results:
- Upload: ⬜ Pass ⬜ Fail
- Processing: ⬜ Pass ⬜ Fail
- Chunks Created: ___ chunks
- Processing Time: ___ seconds
- Search Test: ⬜ Pass ⬜ Fail

Issues Found:
_______________________
_______________________

Notes:
_______________________
_______________________
```

---

## Next Steps

After completing all tests:
1. Document any bugs found
2. Test edge cases
3. Verify production readiness
4. Create user documentation
5. Set up monitoring alerts

---

## Need Help?

If you encounter issues:
1. Check edge function logs
2. Verify file format support
3. Test with simpler files first
4. Check OpenAI API status
5. Review error messages carefully

Good luck testing! 🚀