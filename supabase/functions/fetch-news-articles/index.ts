import { verifyUser } from "../_shared/auth.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Require authenticated user
  const __auth = await verifyUser(req);
  if (!__auth.user) {
    return new Response(JSON.stringify({ error: __auth.error || 'Unauthorized' }), {
      status: __auth.status || 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }


  try {
    const { query, fromDate } = await req.json();

    const NEWS_API_KEY = Deno.env.get("NEWS_API_KEY");
    if (!NEWS_API_KEY) {
      console.error("NEWS_API_KEY is not configured");
      return new Response(
        JSON.stringify({ error: "News API is not configured on the server" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const url =
      `https://newsapi.org/v2/everything?` +
      `q=${encodeURIComponent(query)}` +
      `&from=${fromDate}` +
      `&sortBy=relevancy` +
      `&searchIn=title,description` +
      `&language=en` +
      `&pageSize=20` +
      `&apiKey=${NEWS_API_KEY}`;

    console.log('Fetching news from NewsAPI:', { query, fromDate });

    const response = await fetch(url);
    const data = await response.json();

    if (data.status === "ok") {
      // Calculate exact cutoff time based on date range
      const now = new Date();
      const fromDateTime = new Date(fromDate + 'T00:00:00Z').getTime();
      
      console.log('Filtering articles from:', new Date(fromDateTime).toISOString());
      console.log('Current time:', now.toISOString());
      console.log('Total articles from API:', data.articles.length);
      
      // Extract query keywords for relevance filtering (strip quotes/operators)
      const cleaned = query
        .replace(/"/g, " ")
        .replace(/\b(AND|OR|NOT)\b/gi, " ");
      const queryWords = cleaned.toLowerCase().split(/\s+/).filter((w: string) => w.length > 2);

      // Filter articles: date range + relevance check (title or description must contain a query keyword)
      const filteredArticles = data.articles.filter((article: any) => {
        if (!article.publishedAt) return false;
        const articleDate = new Date(article.publishedAt).getTime();
        if (articleDate < fromDateTime) return false;

        // Relevance check: at least one query word must appear in title or description
        const titleAndDesc = `${article.title || ''} ${article.description || ''}`.toLowerCase();
        return queryWords.length === 0 || queryWords.some((word: string) => titleAndDesc.includes(word));
      });

      console.log('Articles after filtering:', filteredArticles.length);

      // Take top 10 after relevance filtering
      const articles = filteredArticles.slice(0, 10).map((article: any) => ({
        title: article.title,
        description: article.description || "",
        url: article.url,
        source: article.source.name,
        publishedAt: article.publishedAt,
        image: article.urlToImage,
      }));

      console.log(`Successfully fetched ${articles.length} articles (filtered from ${data.articles.length} total)`);

      return new Response(
        JSON.stringify({ articles }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      console.error('NewsAPI error:', data);
      return new Response(
        JSON.stringify({ error: data.message || "Failed to fetch articles" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  } catch (error: any) {
    console.error('Error fetching news:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
