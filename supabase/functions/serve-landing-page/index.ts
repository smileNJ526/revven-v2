import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { DOMParser } from "https://deno.land/x/deno_dom@v0.1.38/deno-dom-wasm.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

// Sanitize HTML by stripping dangerous elements and attributes
function sanitizeHtml(html: string): string {
  try {
    const doc = new DOMParser().parseFromString(html, "text/html");
    if (!doc) return html;

    // Remove script tags
    const scripts = doc.querySelectorAll("script");
    scripts.forEach((el: any) => el.remove());

    // Remove event handler attributes from all elements
    const allElements = doc.querySelectorAll("*");
    const dangerousAttrs = [
      "onload", "onerror", "onclick", "onmouseover", "onmouseout",
      "onfocus", "onblur", "onsubmit", "onchange", "oninput",
      "onkeydown", "onkeyup", "onkeypress", "oncontextmenu",
      "ondblclick", "onmousedown", "onmouseup", "onmousemove",
      "ontouchstart", "ontouchend", "ontouchmove",
    ];
    allElements.forEach((el: any) => {
      dangerousAttrs.forEach((attr) => el.removeAttribute(attr));
      // Remove javascript: URLs from href/src/action
      ["href", "src", "action"].forEach((attr) => {
        const val = el.getAttribute(attr);
        if (val && val.trim().toLowerCase().startsWith("javascript:")) {
          el.removeAttribute(attr);
        }
      });
    });

    // Remove iframe, object, embed, applet
    ["iframe", "object", "embed", "applet"].forEach((tag) => {
      doc.querySelectorAll(tag).forEach((el: any) => el.remove());
    });

    return doc.documentElement?.outerHTML || html;
  } catch (e) {
    console.error("Sanitization error, serving raw HTML:", e);
    return html;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const url = new URL(req.url);
    const host = req.headers.get('host') || '';
    
    const pathParts = url.pathname.split('/').filter(p => p);
    const slug = pathParts[pathParts.length - 1];
    
    if (!slug) {
      return new Response('Page not found', { 
        status: 404,
        headers: { 'Content-Type': 'text/html', ...corsHeaders }
      });
    }

    console.log('Fetching landing page with slug:', slug);

    let { data: landingPage, error } = await supabase
      .from('landing_page_projects')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .single();

    if (error && host) {
      const { data: customDomainPage } = await supabase
        .from('landing_page_projects')
        .select('*')
        .eq('custom_domain', host)
        .eq('is_published', true)
        .eq('domain_verified', true)
        .single();
      
      if (customDomainPage) {
        landingPage = customDomainPage;
        error = null;
      }
    }

    if (error || !landingPage) {
      console.error('Landing page not found:', error);
      return new Response('Page not found', { 
        status: 404,
        headers: { 'Content-Type': 'text/html', ...corsHeaders }
      });
    }

    // Track page view
    await supabase
      .from('landing_page_projects')
      .update({
        page_views: (landingPage.page_views || 0) + 1,
        last_viewed_at: new Date().toISOString()
      })
      .eq('id', landingPage.id);

    // Sanitize HTML before serving
    const sanitizedHtml = sanitizeHtml(landingPage.published_html);

    return new Response(sanitizedHtml, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Content-Security-Policy': "script-src 'none'; object-src 'none';",
      }
    });

  } catch (error) {
    console.error('Error serving landing page:', error);
    return new Response('Internal server error', { 
      status: 500,
      headers: corsHeaders
    });
  }
});
