# Test Documents for Knowledge Base Processing

This folder contains sample documents to test the `process-kb-document` edge function.

## Available Files

### Text Files (Ready to Use)
- **sample-text-file.txt** - Plain text document about knowledge base systems
- **sample-markdown.md** - Markdown formatted document about AI/ML

### Binary Files (Need to Generate)

For **PDF** and **DOCX** testing, you'll need to create or download sample files:

#### Option 1: Convert Existing Files
You can convert the provided text files to PDF/DOCX:
- Open `sample-text-file.txt` or `sample-markdown.md`
- Save/Export as PDF or DOCX from your text editor

#### Option 2: Download Sample Files
Get sample documents from:
- [Sample PDF](https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf)
- Create a simple DOCX in Microsoft Word or Google Docs

#### Option 3: Use Online Tools
- **PDF**: Use tools like Pandoc or any text-to-PDF converter
- **DOCX**: Use Google Docs or Microsoft Word to create a simple document

## Testing Instructions

### Local Testing (if supported)
1. Place your test files in this folder
2. Upload them through the Knowledge Base UI
3. Monitor the edge function logs for processing status

### In-App Testing
1. Go to Knowledge Bases section
2. Select or create a knowledge base
3. Upload the test documents
4. Check document processing status
5. View the chunks created

## Supported File Types

The edge function supports:
- ✅ `.txt` - Plain text files
- ✅ `.md` - Markdown files  
- ✅ `.pdf` - PDF documents (using unpdf library)
- ✅ `.docx` - Microsoft Word documents

## Expected Results

After processing, each document should:
1. Have status "completed"
2. Show extracted text content
3. Be split into multiple chunks
4. Have chunks with embeddings generated

## Troubleshooting

If processing fails:
- Check file size (max 5GB total storage)
- Verify file format is supported
- Check edge function logs for errors
- Ensure document contains extractable text