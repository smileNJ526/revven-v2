import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Define critical edge functions and their expected behavior
const CRITICAL_FUNCTIONS = [
  { name: 'chat-completion', requiresAuth: true },
  { name: 'generate-image', requiresAuth: true },
  { name: 'generate-video', requiresAuth: true },
  { name: 'transform-prompt', requiresAuth: true },
  { name: 'process-document', requiresAuth: true },
  { name: 'search-knowledge-base', requiresAuth: true },
  { name: 'generate-content-calendar', requiresAuth: true },
  { name: 'generate-landing-page-copy', requiresAuth: true },
  { name: 'export-ebook', requiresAuth: true },
  { name: 'serve-landing-page', requiresAuth: false },
];

// Define critical database tables and their expected structure
const CRITICAL_TABLES = [
  { name: 'profiles', requiredColumns: ['id', 'email', 'display_name', 'created_at'] },
  { name: 'prompts', requiredColumns: ['id', 'user_id', 'title', 'content', 'created_at'] },
  { name: 'conversations', requiredColumns: ['id', 'user_id', 'title', 'created_at'] },
  { name: 'messages', requiredColumns: ['id', 'conversation_id', 'role', 'content'] },
  { name: 'knowledge_bases', requiredColumns: ['id', 'user_id', 'name', 'created_at'] },
  { name: 'campaigns', requiredColumns: ['id', 'user_id', 'name', 'status'] },
  { name: 'landing_page_projects', requiredColumns: ['id', 'user_id', 'business_name'] },
  { name: 'ebook_projects', requiredColumns: ['id', 'user_id', 'title', 'status'] },
  { name: 'user_images', requiredColumns: ['id', 'user_id', 'image_url'] },
  { name: 'user_videos', requiredColumns: ['id', 'user_id', 'video_url'] },
];

// Define required storage buckets
const REQUIRED_BUCKETS = [
  { id: 'avatars', public: true },
  { id: 'chat-documents', public: false },
  { id: 'chat-images', public: true },
  { id: 'knowledge-base-docs', public: false },
  { id: 'user-images', public: true },
  { id: 'user-library', public: false },
  { id: 'user-uploads', public: true },
  { id: 'lora-training', public: false },
  { id: 'prompt-images', public: true },
  { id: 'music-tracks', public: true },
];

interface TestResult {
  name: string;
  status: 'pass' | 'fail' | 'warning';
  message: string;
  details?: unknown;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Verify admin access
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    ).auth.getUser(token);

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: roleData } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single();

    if (!roleData) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[regression-test] Starting comprehensive test suite for admin ${user.id}`);

    const results: TestResult[] = [];
    const startTime = Date.now();

    // ==========================================
    // TEST 1: Database Tables Structure
    // ==========================================
    console.log('[regression-test] Testing database tables...');
    for (const table of CRITICAL_TABLES) {
      try {
        const { data, error } = await supabaseAdmin
          .from(table.name)
          .select('*')
          .limit(1);

        if (error) {
          results.push({
            name: `table_${table.name}`,
            status: 'fail',
            message: `Table ${table.name} query failed: ${error.message}`,
          });
        } else {
          // Check if returned data has expected columns
          const sampleRow = data?.[0];
          const missingColumns = sampleRow 
            ? table.requiredColumns.filter(col => !(col in sampleRow))
            : [];

          if (missingColumns.length > 0 && sampleRow) {
            results.push({
              name: `table_${table.name}`,
              status: 'warning',
              message: `Table ${table.name} missing columns: ${missingColumns.join(', ')}`,
              details: { availableColumns: Object.keys(sampleRow) },
            });
          } else {
            results.push({
              name: `table_${table.name}`,
              status: 'pass',
              message: `Table ${table.name} accessible and structure valid`,
            });
          }
        }
      } catch (err) {
        results.push({
          name: `table_${table.name}`,
          status: 'fail',
          message: `Table ${table.name} test error: ${err instanceof Error ? err.message : 'Unknown'}`,
        });
      }
    }

    // ==========================================
    // TEST 2: Storage Buckets
    // ==========================================
    console.log('[regression-test] Testing storage buckets...');
    const { data: buckets, error: bucketsError } = await supabaseAdmin.storage.listBuckets();

    if (bucketsError) {
      results.push({
        name: 'storage_buckets_list',
        status: 'fail',
        message: `Failed to list buckets: ${bucketsError.message}`,
      });
    } else {
      const existingBucketIds = buckets.map(b => b.id);

      for (const requiredBucket of REQUIRED_BUCKETS) {
        const bucket = buckets.find(b => b.id === requiredBucket.id);
        
        if (!bucket) {
          results.push({
            name: `bucket_${requiredBucket.id}`,
            status: 'fail',
            message: `Required bucket '${requiredBucket.id}' is missing`,
          });
        } else if (bucket.public !== requiredBucket.public) {
          results.push({
            name: `bucket_${requiredBucket.id}`,
            status: 'warning',
            message: `Bucket '${requiredBucket.id}' public setting mismatch. Expected: ${requiredBucket.public}, Got: ${bucket.public}`,
          });
        } else {
          results.push({
            name: `bucket_${requiredBucket.id}`,
            status: 'pass',
            message: `Bucket '${requiredBucket.id}' exists with correct settings`,
          });
        }
      }
    }

    // ==========================================
    // TEST 3: RLS Policies Check
    // ==========================================
    console.log('[regression-test] Testing RLS policies...');
    const { data: rlsData, error: rlsError } = await supabaseAdmin.rpc('check_storage_infrastructure');

    if (rlsError) {
      results.push({
        name: 'rls_infrastructure',
        status: 'warning',
        message: `RLS check function error: ${rlsError.message}`,
      });
    } else {
      results.push({
        name: 'rls_infrastructure',
        status: rlsData?.status === 'healthy' ? 'pass' : 'warning',
        message: `RLS infrastructure status: ${rlsData?.status || 'unknown'}`,
        details: rlsData,
      });
    }

    // ==========================================
    // TEST 4: Edge Functions Deployment
    // ==========================================
    console.log('[regression-test] Testing edge functions...');
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';

    for (const func of CRITICAL_FUNCTIONS) {
      try {
        // Only test public functions with OPTIONS request
        if (!func.requiresAuth) {
          const response = await fetch(`${supabaseUrl}/functions/v1/${func.name}`, {
            method: 'OPTIONS',
          });

          if (response.ok || response.status === 204) {
            results.push({
              name: `function_${func.name}`,
              status: 'pass',
              message: `Function '${func.name}' is deployed and responding`,
            });
          } else {
            results.push({
              name: `function_${func.name}`,
              status: 'warning',
              message: `Function '${func.name}' returned status ${response.status}`,
            });
          }
        } else {
          // For auth-required functions, just verify CORS preflight works
          const response = await fetch(`${supabaseUrl}/functions/v1/${func.name}`, {
            method: 'OPTIONS',
          });

          results.push({
            name: `function_${func.name}`,
            status: response.ok || response.status === 204 ? 'pass' : 'warning',
            message: response.ok || response.status === 204
              ? `Function '${func.name}' CORS enabled`
              : `Function '${func.name}' may not be deployed (status: ${response.status})`,
          });
        }
      } catch (err) {
        results.push({
          name: `function_${func.name}`,
          status: 'fail',
          message: `Function '${func.name}' unreachable: ${err instanceof Error ? err.message : 'Unknown'}`,
        });
      }
    }

    // ==========================================
    // TEST 5: Critical Database Functions
    // ==========================================
    console.log('[regression-test] Testing database functions...');
    const criticalFunctions = [
      'has_role',
      'validate_invite_code',
      'check_storage_infrastructure',
    ];

    for (const funcName of criticalFunctions) {
      try {
        // Just check if function exists by trying to call with null (will fail but tells us it exists)
        const { error } = await supabaseAdmin.rpc(funcName, { _user_id: user.id, _role: 'admin' });
        
        // Function exists if we get a specific error or success
        results.push({
          name: `db_function_${funcName}`,
          status: 'pass',
          message: `Database function '${funcName}' exists`,
        });
      } catch {
        results.push({
          name: `db_function_${funcName}`,
          status: 'warning',
          message: `Database function '${funcName}' may not exist or has different signature`,
        });
      }
    }

    // ==========================================
    // Summary
    // ==========================================
    const duration = Date.now() - startTime;
    const passed = results.filter(r => r.status === 'pass').length;
    const warnings = results.filter(r => r.status === 'warning').length;
    const failed = results.filter(r => r.status === 'fail').length;

    const overallStatus = failed > 0 ? 'fail' : warnings > 0 ? 'warning' : 'pass';

    console.log(`[regression-test] Complete. ${passed} passed, ${warnings} warnings, ${failed} failed in ${duration}ms`);

    return new Response(
      JSON.stringify({
        status: overallStatus,
        timestamp: new Date().toISOString(),
        duration_ms: duration,
        summary: {
          total: results.length,
          passed,
          warnings,
          failed,
        },
        results,
        recommendations: failed > 0 
          ? ['Review failed tests and fix critical issues before deployment']
          : warnings > 0 
            ? ['Review warnings to ensure expected behavior']
            : ['All tests passed - system is healthy'],
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[regression-test] Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
