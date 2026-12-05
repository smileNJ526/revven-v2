import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const { bookId, targetLanguage } = await req.json();

    if (!bookId || !targetLanguage) {
      throw new Error("Missing required parameters");
    }

    console.log(`Translating book ${bookId} to ${targetLanguage}...`);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get the original ebook
    const { data: ebook, error: ebookError } = await supabase
      .from('ebook_projects')
      .select('*')
      .eq('id', bookId)
      .single();

    if (ebookError || !ebook) {
      throw new Error('Ebook not found');
    }

    // Ownership check: only the owner may translate their ebook
    if (ebook.user_id !== __auth.user.id) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Original ebook loaded:', ebook.title);

    const chapters = ebook.chapters as Array<{ chapterNumber: number; title: string; content: string }>;
    const toc = ebook.table_of_contents as Array<{ chapterNumber: number; title: string; description: string }>;

    // Translate title
    console.log('Translating title...');
    const titlePrompt = `Translate this ebook title to ${targetLanguage}. Return ONLY the translated title, nothing else:\n\n"${ebook.title}"`;
    
    const titleResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: titlePrompt }],
      }),
    });

    if (!titleResponse.ok) {
      throw new Error(`AI translation failed: ${titleResponse.status}`);
    }

    const titleData = await titleResponse.json();
    const translatedTitle = titleData.choices[0].message.content.trim().replace(/^["']|["']$/g, '');
    console.log('Translated title:', translatedTitle);

    // Translate chapters and TOC
    const translatedChapters = [];
    const translatedTOC = [];

    for (let i = 0; i < chapters.length; i++) {
      const chapter = chapters[i];
      console.log(`Translating chapter ${chapter.chapterNumber}...`);

      const chapterPrompt = `Translate the following to ${targetLanguage}. Maintain the structure and formatting:\n\nTitle: ${chapter.title}\n\nContent:\n${chapter.content}`;

      const chapterResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content: "You are a professional translator. Translate the text accurately while preserving the tone, style, and formatting. Return the translation in this exact format:\n\nTitle: [translated title]\n\nContent:\n[translated content]"
            },
            { role: "user", content: chapterPrompt }
          ],
        }),
      });

      if (!chapterResponse.ok) {
        throw new Error(`Chapter translation failed: ${chapterResponse.status}`);
      }

      const chapterData = await chapterResponse.json();
      const translatedText = chapterData.choices[0].message.content;
      
      // Parse the response
      const titleMatch = translatedText.match(/Title:\s*(.+?)(?:\n|$)/i);
      const contentMatch = translatedText.match(/Content:\s*\n([\s\S]+)/i);
      
      const translatedChapterTitle = titleMatch ? titleMatch[1].trim() : chapter.title;
      const translatedContent = contentMatch ? contentMatch[1].trim() : translatedText;

      translatedChapters.push({
        chapterNumber: chapter.chapterNumber,
        title: translatedChapterTitle,
        content: translatedContent
      });

      // Translate TOC entry if exists
      const tocEntry = toc.find(t => t.chapterNumber === chapter.chapterNumber);
      if (tocEntry) {
        translatedTOC.push({
          chapterNumber: chapter.chapterNumber,
          title: translatedChapterTitle,
          description: tocEntry.description // Could translate this too if needed
        });
      }

      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log('All chapters translated successfully');

    // Create new ebook project with translated content
    const authHeader = req.headers.get('Authorization');
    const token = authHeader?.replace('Bearer ', '');
    const { data: { user } } = await supabase.auth.getUser(token);

    if (!user) {
      throw new Error('Not authenticated');
    }

    const { data: newEbook, error: createError } = await supabase
      .from('ebook_projects')
      .insert({
        user_id: user.id,
        title: `${translatedTitle} (${targetLanguage})`,
        author_name: ebook.author_name,
        topic: ebook.topic,
        target_audience: ebook.target_audience,
        tone: ebook.tone,
        cta_enabled: ebook.cta_enabled,
        cta_text: ebook.cta_text, // Could translate this too
        cta_url: ebook.cta_url,
        table_of_contents: translatedTOC,
        chapters: translatedChapters,
        book_cover_url: ebook.book_cover_url,
        status: 'completed',
      })
      .select()
      .single();

    if (createError) {
      throw createError;
    }

    console.log('Translated ebook created:', newEbook.id);

    return new Response(
      JSON.stringify({
        success: true,
        newBookId: newEbook.id,
        translatedTitle: translatedTitle,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('Translation error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Translation failed' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});