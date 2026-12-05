import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const auth = await verifyUser(req);
  if (!auth.user) return unauthorizedResponse(corsHeaders, auth.error);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { kbId, format = 'json' } = await req.json();

    if (!kbId) {
      return new Response(
        JSON.stringify({ error: "Knowledge base ID is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get KB details (scoped to caller)
    const { data: kb, error: kbError } = await supabase
      .from("knowledge_bases")
      .select("*")
      .eq("id", kbId)
      .eq("user_id", auth.user.id)
      .single();

    if (kbError) throw kbError;
    if (!kb) {
      return new Response(
        JSON.stringify({ error: "Knowledge base not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get all documents for this KB
    const { data: documents, error: docsError } = await supabase
      .from("knowledge_base_documents")
      .select("*")
      .eq("kb_id", kbId)
      .eq("status", "completed")
      .order("created_at", { ascending: true });

    if (docsError) throw docsError;

    // Get all chunks for these documents
    const { data: chunks, error: chunksError } = await supabase
      .from("knowledge_base_chunks")
      .select("*")
      .eq("kb_id", kbId)
      .order("document_id, chunk_index", { ascending: true });

    if (chunksError) throw chunksError;

    // Organize chunks by document
    const documentMap = new Map();
    documents?.forEach(doc => {
      documentMap.set(doc.id, {
        ...doc,
        chunks: []
      });
    });

    chunks?.forEach(chunk => {
      const doc = documentMap.get(chunk.document_id);
      if (doc) {
        doc.chunks.push({
          index: chunk.chunk_index,
          content: chunk.content,
          metadata: chunk.metadata
        });
      }
    });

    const exportData = {
      knowledge_base: {
        id: kb.id,
        name: kb.name,
        description: kb.description,
        created_at: kb.created_at,
        exported_at: new Date().toISOString()
      },
      documents: Array.from(documentMap.values())
    };

    let responseContent: string;
    let contentType: string;
    let filename: string;

    if (format === 'markdown') {
      // Format as markdown
      let markdown = `# ${kb.name}\n\n`;
      if (kb.description) {
        markdown += `${kb.description}\n\n`;
      }
      markdown += `---\n\n`;

      exportData.documents.forEach(doc => {
        markdown += `## ${doc.file_name || 'Untitled Document'}\n\n`;
        markdown += `**File Size:** ${doc.file_size ? `${(doc.file_size / 1024).toFixed(2)} KB` : 'N/A'}\n`;
        markdown += `**Created:** ${new Date(doc.created_at).toLocaleDateString()}\n`;
        markdown += `**Chunks:** ${doc.chunks.length}\n\n`;
        
        doc.chunks.forEach((chunk: any) => {
          markdown += `${chunk.content}\n\n`;
        });
        
        markdown += `---\n\n`;
      });

      responseContent = markdown;
      contentType = 'text/markdown';
      filename = `${kb.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.md`;
    } else if (format === 'text') {
      // Format as plain text
      let text = `${kb.name}\n`;
      text += '='.repeat(kb.name.length) + '\n\n';
      if (kb.description) {
        text += `${kb.description}\n\n`;
      }
      text += '---\n\n';

      exportData.documents.forEach(doc => {
        text += `${doc.file_name || 'Untitled Document'}\n`;
        text += `File Size: ${doc.file_size ? `${(doc.file_size / 1024).toFixed(2)} KB` : 'N/A'}\n`;
        text += `Created: ${new Date(doc.created_at).toLocaleDateString()}\n`;
        text += `Chunks: ${doc.chunks.length}\n\n`;
        
        doc.chunks.forEach((chunk: any) => {
          text += `${chunk.content}\n\n`;
        });
        
        text += '---\n\n';
      });

      responseContent = text;
      contentType = 'text/plain';
      filename = `${kb.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.txt`;
    } else {
      // Format as JSON
      responseContent = JSON.stringify(exportData, null, 2);
      contentType = 'application/json';
      filename = `${kb.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json`;
    }

    return new Response(responseContent, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
      }
    });
  } catch (error) {
    console.error("Error exporting KB content:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Failed to export content",
        details: error instanceof Error ? error.stack : undefined
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  }
});
