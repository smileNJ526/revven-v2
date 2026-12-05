import { createClient } from "@supabase/supabase-js"
import { writeFileSync } from 'fs';
import 'dotenv/config';

// ===== CONFIGURATION =====
const SUPABASE_URL = process.env.DB1_URL!;
const SERVICE_ROLE_KEY = process.env.DB1_SERVICE_ROLE_KEY!;
const oldSupabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

const DB2_URL = process.env.DB2_URL!;
const DB2_SERVICE_ROLE_KEY = process.env.DB2_SERVICE_ROLE_KEY!;
const newSupabase = createClient(DB2_URL, DB2_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

// Buckets to copy
const BUCKETS_TO_COPY = [
  'avatars',
  'user-images',
  'ebook-covers',
  'coloring-book-covers',
  'lora-training',
  'trained-loras',
  'competitor-emails',
  'my-emails',
  'landing-pages',
  'image-packs',
  'tool-images',
  'prompt-images'
]

async function listAllFiles(bucketName: string, path: string = ''): Promise<string[]> {
  const allFiles: string[] = [];
  
  const { data: items, error } = await oldSupabase.storage
    .from(bucketName)
    .list(path, { limit: 1000 });

  if (error) {
    console.log(`Error listing ${path}: ${JSON.stringify(error)}`);
    return allFiles;
  }

  for (const item of items || []) {
    const fullPath = path ? `${path}/${item.name}` : item.name;
    
    if (item.id === null) {
      // It's a folder, recurse into it
      const subFiles = await listAllFiles(bucketName, fullPath);
      allFiles.push(...subFiles);
    } else {
      // It's a file
      allFiles.push(fullPath);
    }
  }

  return allFiles;
}

async function copyBucket(bucketName: string): Promise<{ path: string; error: string }[]> {
  console.log(`\n📦 Processing bucket: ${bucketName}`);

  try {
    // 1. Create bucket in new project if it doesn't exist
    const { data: bucketInfo } = await oldSupabase.storage.getBucket(bucketName);

    if (bucketInfo) {
      const { error: createError } = await newSupabase.storage.createBucket(bucketName, {
        public: bucketInfo.public,
        fileSizeLimit: bucketInfo.file_size_limit,
        allowedMimeTypes: bucketInfo.allowed_mime_types
      });

      if (createError && !createError.message?.includes('already exists')) {
        console.log(`⚠️  Bucket creation error: ${JSON.stringify(createError)}`);
      } else {
        console.log(`✓ Bucket ready in new project`);
      }
    }
  } catch (error: any) {
    console.log(`⚠️  Bucket setup error: ${JSON.stringify(error)}`);
  }

  // 2. List all files recursively
  console.log('📋 Listing all files...');
  const files = await listAllFiles(bucketName);
  console.log(`Found ${files.length} files`);

  // 3. Copy each file
  let copied = 0;
  let failed = 0;
  const failedFiles: { path: string; error: string }[] = [];

  for (const filePath of files) {
    try {
      // Download from old
      const { data: fileData, error: downloadError } = await oldSupabase.storage
        .from(bucketName)
        .download(filePath);

      if (downloadError) {
        throw new Error(`Download failed: ${JSON.stringify(downloadError)}`);
      }

      if (!fileData) {
        throw new Error('No file data returned');
      }

      // Upload to new
      const { error: uploadError } = await newSupabase.storage
        .from(bucketName)
        .upload(filePath, fileData, {
          contentType: fileData.type || 'application/octet-stream',
          upsert: true
        });

      if (uploadError) {
        throw new Error(`Upload failed: ${JSON.stringify(uploadError)}`);
      }

      copied++;
      console.log(`  ✓ ${filePath}`);
    } catch (error: any) {
      failed++;
      const errorMsg = error?.message || JSON.stringify(error) || 'Unknown error';
      failedFiles.push({ path: filePath, error: errorMsg });
      console.log(`  ❌ ${filePath}: ${errorMsg}`);
    }
  }

  console.log(`\n✅ Bucket ${bucketName}: ${copied} copied, ${failed} failed`);
  
  if (failedFiles.length > 0) {
    console.log('\nFailed files:');
    failedFiles.forEach(({ path, error }) => {
      console.log(`  ${path}: ${error}`);
    });
  }

  return failedFiles;
}

async function copyAllStorage() {
  console.log('🚀 Starting storage migration...');
  console.log(`From: ${SUPABASE_URL}`);
  console.log(`To: ${DB2_URL}`);

  const allFailedFiles: { bucket: string; path: string; error: string }[] = [];

  for (const bucket of BUCKETS_TO_COPY) {
    const bucketFailures = await copyBucket(bucket);
    allFailedFiles.push(...bucketFailures.map(f => ({ bucket, ...f })));
  }

  console.log('\n✅ Migration complete!');

  // Write failed files to a JSON file
  if (allFailedFiles.length > 0) {
    const failureReport = {
      timestamp: new Date().toISOString(),
      totalFailed: allFailedFiles.length,
      failures: allFailedFiles
    };
    
    writeFileSync('storage-migration-failures.json', JSON.stringify(failureReport, null, 2));
    console.log(`\n📝 Failed files report saved to: storage-migration-failures.json`);
  } else {
    console.log('\n🎉 All files copied successfully!');
  }
}

// Separate function to retry failed files from the report
async function retryFailedFiles(reportPath: string = 'storage-migration-failures.json') {
  console.log('🔄 Starting retry of failed files...');
  
  // Read the failure report
  const fs = await import('fs');
  if (!fs.existsSync(reportPath)) {
    console.log('❌ No failure report found at:', reportPath);
    return;
  }

  const report = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
  console.log(`Found ${report.totalFailed} failed files from ${report.timestamp}`);

  const stillFailed: { bucket: string; path: string; error: string }[] = [];
  const nowSucceeded: { bucket: string; path: string }[] = [];

  for (const failure of report.failures) {
    const { bucket, path, error } = failure;

    console.log(`\n🔄 Retrying: ${bucket}/${path}`);

    try {
      // Download from old
      const { data: fileData, error: downloadError } = await oldSupabase.storage
        .from(bucket)
        .download(path);

      if (downloadError) {
        throw new Error(`Download failed: ${JSON.stringify(downloadError)}`);
      }

      if (!fileData) {
        throw new Error('No file data returned');
      }

      // Upload to new with retry logic
      let uploadSuccess = false;
      let lastError = null;

      for (let attempt = 1; attempt <= 3; attempt++) {
        const { error: uploadError } = await newSupabase.storage
          .from(bucket)
          .upload(path, fileData, {
            contentType: fileData.type || 'application/octet-stream',
            upsert: true
          });

        if (!uploadError) {
          uploadSuccess = true;
          break;
        }

        lastError = uploadError;
        console.log(`  ⚠️  Attempt ${attempt} failed: ${uploadError.message}`);
        
        // Wait before retry (exponential backoff)
        if (attempt < 3) {
          const waitTime = Math.pow(2, attempt) * 1000;
          console.log(`  ⏳ Waiting ${waitTime}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
        }
      }

      if (uploadSuccess) {
        console.log(`  ✅ Success: ${path}`);
        nowSucceeded.push({ bucket, path });
      } else {
        throw new Error(`Upload failed after 3 attempts: ${JSON.stringify(lastError)}`);
      }
    } catch (error: any) {
      const errorMsg = error?.message || JSON.stringify(error) || 'Unknown error';
      stillFailed.push({ bucket, path, error: errorMsg });
      console.log(`  ❌ Still failed: ${errorMsg}`);
    }
  }

  // Summary
  console.log('\n📊 Retry Summary:');
  console.log(`  ✅ Succeeded: ${nowSucceeded.length}`);
  console.log(`  ❌ Still failed: ${stillFailed.length}`);

  // Update failure report
  if (stillFailed.length > 0) {
    const updatedReport = {
      timestamp: new Date().toISOString(),
      originalTimestamp: report.timestamp,
      totalFailed: stillFailed.length,
      totalSucceeded: nowSucceeded.length,
      failures: stillFailed
    };

    writeFileSync(reportPath, JSON.stringify(updatedReport, null, 2));
    console.log(`\n📝 Updated failure report saved to: ${reportPath}`);
  } else {
    // Delete the report if all succeeded
    fs.unlinkSync(reportPath);
    console.log(`\n🎉 All files copied successfully! Deleted failure report.`);
  }
}

// Function to download large files locally
async function downloadLargeFiles() {
  console.log('📥 Downloading large training_data.zip files...');
  
  const fs = await import('fs');
  const path = await import('path');
  
  // Read failure report to find files to download
  if (!fs.existsSync('storage-migration-failures.json')) {
    console.log('❌ No failure report found');
    return;
  }
  
  const report = JSON.parse(fs.readFileSync('storage-migration-failures.json', 'utf-8'));
  const largeFiles = report.failures.filter((f: any) => 
    f.path.includes('training_data.zip')
  );
  
  console.log(`Found ${largeFiles.length} large files to download`);
  
  // Create download directory
  const downloadDir = 'downloaded-large-files';
  if (!fs.existsSync(downloadDir)) {
    fs.mkdirSync(downloadDir, { recursive: true });
  }
  
  for (const file of largeFiles) {
    try {
      console.log(`\n📥 Downloading: ${file.bucket}/${file.path}`);
      
      const { data: fileData, error } = await oldSupabase.storage
        .from(file.bucket)
        .download(file.path);
      
      if (error) throw error;
      if (!fileData) throw new Error('No data');
      
      // Create subdirectory structure
      const fullPath = path.join(downloadDir, file.bucket, file.path);
      const dir = path.dirname(fullPath);
      
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      // Save file
      const buffer = Buffer.from(await fileData.arrayBuffer());
      fs.writeFileSync(fullPath, buffer);
      
      console.log(`  ✅ Saved to: ${fullPath} (${(buffer.length / 1024 / 1024).toFixed(2)} MB)`);
    } catch (error: any) {
      console.log(`  ❌ Failed: ${error.message}`);
    }
  }
  
  console.log('\n✅ Download complete!');
  console.log(`\n📁 Files saved to: ${downloadDir}/`);
  console.log('💡 Upload these files manually via DB2 Storage UI to complete migration.');
}

// ===== USAGE =====
// Uncomment one of these to run:

// Run initial migration (saves failures to JSON):
// copyAllStorage().catch(error => {
//   console.error('Fatal error:', JSON.stringify(error));
//   process.exit(1);
// });

// Retry failed files from the report:
// retryFailedFiles().catch(error => {
//   console.error('Fatal error:', JSON.stringify(error));
//   process.exit(1);
// });

// Download large files locally for manual upload:
downloadLargeFiles().catch(error => {
  console.error('Fatal error:', JSON.stringify(error));
  process.exit(1);
});
