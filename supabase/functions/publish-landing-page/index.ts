import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import DOMPurify from "npm:isomorphic-dompurify@2.16.0";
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
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { projectId } = await req.json();

    if (!projectId) {
      return new Response(
        JSON.stringify({ error: 'Project ID is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    console.log('Publishing landing page:', projectId, 'by user:', auth.user.id);

    // Fetch the project — must belong to caller
    const { data: project, error: fetchError } = await supabase
      .from('landing_page_projects')
      .select('*')
      .eq('id', projectId)
      .eq('user_id', auth.user.id)
      .single();

    if (fetchError || !project) {
      console.error('Project not found or not owned by caller:', fetchError);
      return new Response(
        JSON.stringify({ error: 'Project not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    // Generate slug if not exists
    let slug = project.slug;
    if (!slug) {
      const { data: generatedSlug } = await supabase
        .rpc('generate_landing_page_slug', {
          business_name: project.business_name,
          project_id: projectId
        });
      slug = generatedSlug;
    }

    // Generate the complete HTML
    const publishedHtml = generateHTML(project, slug);

    // Generate public URL using the serve-landing-page edge function
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const publicUrl = `${supabaseUrl}/functions/v1/serve-landing-page/${slug}`;

    // Update the project with published data
    const { error: updateError } = await supabase
      .from('landing_page_projects')
      .update({
        slug,
        is_published: true,
        published_at: new Date().toISOString(),
        published_html: publishedHtml,
        public_url: publicUrl,
        status: 'draft' // Keep status as draft, use is_published for publish state
      })
      .eq('id', projectId)
      .eq('user_id', auth.user.id);

    if (updateError) {
      console.error('Error updating project:', updateError);
      return new Response(
        JSON.stringify({ error: 'Failed to publish project' }),
        { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        slug,
        publicUrl
      }),
      { headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );

  } catch (error) {
    console.error('Error publishing landing page:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }
});

function escapeHTML(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function generateHTML(project: any, slug: string): string {
  const copy = project.generated_copy || {};
  const brand = project.brand_colors || { primary: '#000000', secondary: '#666666' };
  const formConfig = project.form_config || { fields: ['email', 'first_name'], submitText: 'Submit' };
  const templateId = project.template_id || 'apex';
  
  const formSubmitUrl = `${Deno.env.get('SUPABASE_URL')?.replace('/v1', '')}/functions/v1/handle-form-submission`;

  // Get template-specific styles
  const templateStyles = getTemplateStyles(templateId, brand);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHTML(copy.hero?.headline || project.business_name)}</title>
  <meta name="description" content="${escapeHTML(copy.hero?.subheadline || project.main_offer)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet">
  <style>
    ${templateStyles}
  </style>
</head>
<body>
  <section class="hero">
    <div class="hero-background"></div>
    <div class="container">
      <div class="hero-content">
        <h1 class="hero-headline">${escapeHTML(copy.hero?.headline || project.main_offer)}</h1>
        <p class="hero-subheadline">${escapeHTML(copy.hero?.subheadline || project.landing_page_goal)}</p>
        <button class="cta-button" onclick="document.getElementById('form').scrollIntoView({behavior: 'smooth'})">${escapeHTML(copy.hero?.ctaText || 'Get Started')}</button>
      </div>
    </div>
  </section>

  ${copy.benefits?.items?.length > 0 ? `
  <section class="benefits">
    <div class="container">
      <h2 class="section-heading">${escapeHTML(copy.benefits.heading || 'Why Choose Us')}</h2>
      <div class="benefit-grid">
        ${copy.benefits.items.map((benefit: any, index: number) => `
          <div class="benefit-card" style="animation-delay: ${index * 0.1}s">
            <div class="benefit-icon">
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="16" cy="16" r="16" fill="currentColor" opacity="0.1"/>
                <path d="M10 16L14 20L22 12" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <h3 class="benefit-title">${escapeHTML(benefit.title)}</h3>
            <p class="benefit-description">${escapeHTML(benefit.description)}</p>
          </div>
        `).join('')}
      </div>
    </div>
  </section>
  ` : ''}

  ${copy.features?.items?.length > 0 ? `
  <section class="features">
    <div class="container">
      <h2 class="section-heading">${escapeHTML(copy.features.heading || 'Features')}</h2>
      <div class="feature-list">
        ${copy.features.items.map((feature: any, index: number) => `
          <div class="feature-item" style="animation-delay: ${index * 0.1}s">
            <div class="feature-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M5 13L9 17L19 7" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="feature-content">
              <h3 class="feature-title">${escapeHTML(feature.title)}</h3>
              <p class="feature-description">${escapeHTML(feature.description)}</p>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  </section>
  ` : ''}

  <section class="form-section" id="form">
    <div class="container">
      <div class="form-wrapper">
        <div class="form-header">
          <h2 class="form-heading">${escapeHTML(copy.finalCta?.heading || 'Get Started Now')}</h2>
          ${copy.finalCta?.subheading ? `<p class="form-subheading">${escapeHTML(copy.finalCta.subheading)}</p>` : ''}
        </div>
        <form class="lead-form" action="${formSubmitUrl}" method="POST" onsubmit="handleSubmit(event)">
          <input type="hidden" name="landing_page_id" value="${project.id}">
          ${formConfig.fields?.includes('first_name') ? `
          <div class="form-group">
            <label for="first_name">First Name</label>
            <input type="text" id="first_name" name="first_name" required placeholder="John">
          </div>
          ` : ''}
          ${formConfig.fields?.includes('last_name') ? `
          <div class="form-group">
            <label for="last_name">Last Name</label>
            <input type="text" id="last_name" name="last_name" required placeholder="Doe">
          </div>
          ` : ''}
          <div class="form-group">
            <label for="email">Email Address</label>
            <input type="email" id="email" name="email" required placeholder="john@example.com">
          </div>
          ${formConfig.fields?.includes('phone') ? `
          <div class="form-group">
            <label for="phone">Phone Number</label>
            <input type="tel" id="phone" name="phone" placeholder="+1 (555) 000-0000">
          </div>
          ` : ''}
          ${formConfig.fields?.includes('company') ? `
          <div class="form-group">
            <label for="company">Company</label>
            <input type="text" id="company" name="company" placeholder="Acme Inc.">
          </div>
          ` : ''}
          <button type="submit" class="submit-button">
            <span>${escapeHTML(formConfig.submitText || 'Get Started')}</span>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M4 10H16M16 10L11 5M16 10L11 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </form>
      </div>
    </div>
  </section>

  <script>
    async function handleSubmit(e) {
      e.preventDefault();
      const form = e.target;
      const submitBtn = form.querySelector('.submit-button');
      const originalText = submitBtn.innerHTML;
      
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span>Submitting...</span>';
      
      const formData = new FormData(form);
      const data = Object.fromEntries(formData);
      
      try {
        const response = await fetch('${formSubmitUrl}', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        
        if (response.ok) {
          submitBtn.innerHTML = '<span>✓ Success!</span>';
          setTimeout(() => {
            ${formConfig.redirectUrl ? `window.location.href = '${formConfig.redirectUrl}';` : `
            alert('${escapeHTML(formConfig.thankYouMessage || 'Thank you for your submission!')}');
            form.reset();
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
            `}
          }, 1000);
        } else {
          throw new Error('Submission failed');
        }
      } catch (error) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
        alert('There was an error submitting your form. Please try again.');
      }
    }
  </script>
</body>
</html>`;
}

function getTemplateStyles(templateId: string, brand: any): string {
  const baseStyles = `
    :root {
      --primary: ${brand.primary};
      --secondary: ${brand.secondary};
      --font-display: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      --font-body: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    html {
      scroll-behavior: smooth;
    }
    
    body {
      font-family: var(--font-body);
      line-height: 1.6;
      color: #1a1a1a;
      background: #ffffff;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    
    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 24px;
    }
    
    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(30px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    
    @keyframes scaleIn {
      from {
        opacity: 0;
        transform: scale(0.95);
      }
      to {
        opacity: 1;
        transform: scale(1);
      }
    }
    
    @keyframes float {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-20px); }
    }
    
    @keyframes gradient {
      0% { background-position: 0% 50%; }
      50% { background-position: 100% 50%; }
      100% { background-position: 0% 50%; }
    }
  `;

  const templateSpecificStyles: Record<string, string> = {
    apex: `
      /* Apex Template - Bold & Dark */
      body { background: #0a0a0a; color: #ffffff; }
      
      .hero {
        position: relative;
        min-height: 100vh;
        display: flex;
        align-items: center;
        background: linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 100%);
        overflow: hidden;
      }
      
      .hero-background {
        position: absolute;
        inset: 0;
        background: 
          radial-gradient(circle at 20% 20%, ${brand.secondary}22 0%, transparent 50%),
          radial-gradient(circle at 80% 80%, ${brand.primary}22 0%, transparent 50%);
        animation: float 8s ease-in-out infinite;
      }
      
      .hero-background::before {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(45deg, transparent 30%, ${brand.secondary}11 50%, transparent 70%);
        animation: gradient 15s ease infinite;
        background-size: 200% 200%;
      }
      
      .hero-content {
        position: relative;
        z-index: 10;
        text-align: center;
        animation: fadeInUp 1s ease-out;
      }
      
      .hero-headline {
        font-family: var(--font-display);
        font-size: clamp(2.5rem, 6vw, 5rem);
        font-weight: 800;
        line-height: 1.1;
        margin-bottom: 24px;
        background: linear-gradient(135deg, #ffffff 0%, ${brand.secondary} 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }
      
      .hero-subheadline {
        font-size: clamp(1.1rem, 2vw, 1.5rem);
        color: rgba(255, 255, 255, 0.8);
        max-width: 700px;
        margin: 0 auto 40px;
        line-height: 1.6;
      }
      
      .cta-button {
        display: inline-flex;
        align-items: center;
        gap: 12px;
        background: ${brand.secondary};
        color: #000000;
        padding: 18px 48px;
        font-size: 1.125rem;
        font-weight: 700;
        border: none;
        border-radius: 12px;
        cursor: pointer;
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        box-shadow: 0 10px 40px ${brand.secondary}40;
      }
      
      .cta-button:hover {
        transform: translateY(-2px);
        box-shadow: 0 20px 60px ${brand.secondary}60;
      }
      
      .benefits, .features {
        padding: 120px 0;
        background: #0a0a0a;
      }
      
      .section-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 800;
        text-align: center;
        margin-bottom: 64px;
        background: linear-gradient(135deg, #ffffff 0%, ${brand.secondary} 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }
      
      .benefit-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 32px;
      }
      
      .benefit-card {
        background: linear-gradient(135deg, #1a1a1a 0%, #0f0f0f 100%);
        padding: 40px;
        border-radius: 24px;
        border: 1px solid rgba(255, 255, 255, 0.05);
        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        animation: fadeInUp 0.6s ease-out both;
        backdrop-filter: blur(10px);
      }
      
      .benefit-card:hover {
        transform: translateY(-8px);
        border-color: ${brand.secondary}60;
        box-shadow: 0 20px 60px ${brand.secondary}20;
      }
      
      .benefit-icon {
        color: ${brand.secondary};
        margin-bottom: 24px;
        display: inline-block;
      }
      
      .benefit-title {
        font-size: 1.5rem;
        font-weight: 700;
        margin-bottom: 12px;
        color: #ffffff;
      }
      
      .benefit-description {
        color: rgba(255, 255, 255, 0.7);
        line-height: 1.7;
      }
      
      .feature-list {
        max-width: 900px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
      }
      
      .feature-item {
        display: flex;
        gap: 24px;
        align-items: flex-start;
        padding: 32px;
        background: linear-gradient(135deg, #1a1a1a 0%, #0f0f0f 100%);
        border-radius: 16px;
        border: 1px solid rgba(255, 255, 255, 0.05);
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .feature-item:hover {
        border-color: ${brand.secondary}40;
        transform: translateX(8px);
      }
      
      .feature-icon {
        color: ${brand.secondary};
        flex-shrink: 0;
      }
      
      .feature-title {
        font-size: 1.25rem;
        font-weight: 700;
        margin-bottom: 8px;
        color: #ffffff;
      }
      
      .feature-description {
        color: rgba(255, 255, 255, 0.7);
        line-height: 1.7;
      }
      
      .form-section {
        padding: 120px 0;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        position: relative;
        overflow: hidden;
      }
      
      .form-section::before {
        content: '';
        position: absolute;
        inset: 0;
        background: radial-gradient(circle at 50% 50%, rgba(255,255,255,0.1) 0%, transparent 70%);
      }
      
      .form-wrapper {
        max-width: 600px;
        margin: 0 auto;
        position: relative;
        z-index: 10;
      }
      
      .form-header {
        text-align: center;
        margin-bottom: 48px;
      }
      
      .form-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 800;
        margin-bottom: 16px;
        color: #ffffff;
      }
      
      .form-subheading {
        font-size: 1.125rem;
        color: rgba(255, 255, 255, 0.9);
      }
      
      .lead-form {
        background: rgba(255, 255, 255, 0.95);
        backdrop-filter: blur(20px);
        padding: 48px;
        border-radius: 24px;
        box-shadow: 0 30px 90px rgba(0, 0, 0, 0.3);
      }
      
      .form-group {
        margin-bottom: 24px;
      }
      
      .form-group label {
        display: block;
        margin-bottom: 8px;
        color: #1a1a1a;
        font-weight: 600;
        font-size: 0.9375rem;
      }
      
      .form-group input {
        width: 100%;
        padding: 16px;
        border: 2px solid #e5e5e5;
        border-radius: 12px;
        font-size: 1rem;
        transition: all 0.3s ease;
        font-family: var(--font-body);
      }
      
      .form-group input:focus {
        outline: none;
        border-color: ${brand.secondary};
        box-shadow: 0 0 0 4px ${brand.secondary}20;
      }
      
      .submit-button {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        background: #000000;
        color: #ffffff;
        padding: 18px;
        border: none;
        border-radius: 12px;
        font-size: 1.125rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.3s ease;
        font-family: var(--font-display);
      }
      
      .submit-button:hover:not(:disabled) {
        background: ${brand.secondary};
        color: #000000;
        transform: translateY(-2px);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
      }
      
      .submit-button:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
      
      @media (max-width: 768px) {
        .hero { min-height: 80vh; padding: 80px 0; }
        .benefits, .features, .form-section { padding: 80px 0; }
        .lead-form { padding: 32px 24px; }
        .benefit-grid { grid-template-columns: 1fr; }
      }
    `,
    
    clarity: `
      /* Clarity Template - Minimal & Clean */
      body { background: #ffffff; color: #1a1a1a; }
      
      .hero {
        min-height: 90vh;
        display: flex;
        align-items: center;
        background: #ffffff;
        padding: 120px 0;
      }
      
      .hero-background { display: none; }
      
      .hero-content {
        text-align: center;
        animation: fadeInUp 1s ease-out;
      }
      
      .hero-headline {
        font-family: var(--font-display);
        font-size: clamp(2.5rem, 6vw, 4.5rem);
        font-weight: 800;
        line-height: 1.1;
        margin-bottom: 24px;
        color: #1a1a1a;
        letter-spacing: -0.02em;
      }
      
      .hero-subheadline {
        font-size: clamp(1.125rem, 2vw, 1.375rem);
        color: #666666;
        max-width: 650px;
        margin: 0 auto 48px;
        line-height: 1.7;
      }
      
      .cta-button {
        background: ${brand.primary};
        color: #ffffff;
        padding: 16px 40px;
        font-size: 1.0625rem;
        font-weight: 600;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        transition: all 0.2s ease;
        box-shadow: 0 4px 16px ${brand.primary}30;
      }
      
      .cta-button:hover {
        transform: translateY(-1px);
        box-shadow: 0 8px 24px ${brand.primary}40;
      }
      
      .benefits, .features {
        padding: 100px 0;
        background: #fafafa;
      }
      
      .features { background: #ffffff; }
      
      .section-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 2.75rem);
        font-weight: 700;
        text-align: center;
        margin-bottom: 64px;
        color: #1a1a1a;
        letter-spacing: -0.01em;
      }
      
      .benefit-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 40px;
        max-width: 1100px;
        margin: 0 auto;
      }
      
      .benefit-card {
        background: #ffffff;
        padding: 40px 32px;
        border-radius: 12px;
        border: 1px solid #e5e5e5;
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .benefit-card:hover {
        border-color: ${brand.primary};
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08);
        transform: translateY(-4px);
      }
      
      .benefit-icon {
        color: ${brand.primary};
        margin-bottom: 20px;
      }
      
      .benefit-title {
        font-size: 1.375rem;
        font-weight: 700;
        margin-bottom: 12px;
        color: #1a1a1a;
      }
      
      .benefit-description {
        color: #666666;
        line-height: 1.7;
        font-size: 1rem;
      }
      
      .feature-list {
        max-width: 800px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 32px;
      }
      
      .feature-item {
        display: flex;
        gap: 24px;
        align-items: flex-start;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .feature-icon {
        color: ${brand.primary};
        flex-shrink: 0;
        margin-top: 4px;
      }
      
      .feature-title {
        font-size: 1.25rem;
        font-weight: 700;
        margin-bottom: 8px;
        color: #1a1a1a;
      }
      
      .feature-description {
        color: #666666;
        line-height: 1.7;
      }
      
      .form-section {
        padding: 100px 0;
        background: ${brand.primary};
      }
      
      .form-wrapper {
        max-width: 560px;
        margin: 0 auto;
      }
      
      .form-header {
        text-align: center;
        margin-bottom: 40px;
      }
      
      .form-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 2.75rem);
        font-weight: 700;
        margin-bottom: 12px;
        color: #ffffff;
      }
      
      .form-subheading {
        font-size: 1.0625rem;
        color: rgba(255, 255, 255, 0.9);
      }
      
      .lead-form {
        background: #ffffff;
        padding: 40px;
        border-radius: 16px;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15);
      }
      
      .form-group {
        margin-bottom: 20px;
      }
      
      .form-group label {
        display: block;
        margin-bottom: 8px;
        color: #1a1a1a;
        font-weight: 600;
        font-size: 0.875rem;
      }
      
      .form-group input {
        width: 100%;
        padding: 14px 16px;
        border: 1.5px solid #e5e5e5;
        border-radius: 8px;
        font-size: 1rem;
        transition: all 0.2s ease;
        font-family: var(--font-body);
      }
      
      .form-group input:focus {
        outline: none;
        border-color: ${brand.primary};
        box-shadow: 0 0 0 3px ${brand.primary}15;
      }
      
      .submit-button {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        background: ${brand.primary};
        color: #ffffff;
        padding: 16px;
        border: none;
        border-radius: 8px;
        font-size: 1.0625rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
        font-family: var(--font-display);
      }
      
      .submit-button:hover:not(:disabled) {
        background: ${brand.secondary};
        transform: translateY(-1px);
      }
      
      .submit-button:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      
      @media (max-width: 768px) {
        .hero { padding: 80px 0; min-height: 70vh; }
        .benefits, .features, .form-section { padding: 80px 0; }
        .lead-form { padding: 32px 24px; }
        .benefit-grid { grid-template-columns: 1fr; gap: 24px; }
      }
    `,
    
    impact: `
      /* Impact Template - Corporate & Professional */
      body { background: #f8fafc; color: #1e293b; }
      
      .hero {
        min-height: 85vh;
        display: flex;
        align-items: center;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        position: relative;
        overflow: hidden;
      }
      
      .hero-background {
        position: absolute;
        inset: 0;
        background: 
          linear-gradient(45deg, transparent 30%, rgba(255,255,255,0.05) 50%, transparent 70%);
        background-size: 200% 200%;
        animation: gradient 15s ease infinite;
      }
      
      .hero-content {
        position: relative;
        z-index: 10;
        text-align: center;
        animation: fadeInUp 1s ease-out;
      }
      
      .hero-headline {
        font-family: var(--font-display);
        font-size: clamp(2.5rem, 6vw, 4.5rem);
        font-weight: 700;
        line-height: 1.15;
        margin-bottom: 24px;
        color: #ffffff;
      }
      
      .hero-subheadline {
        font-size: clamp(1.125rem, 2vw, 1.375rem);
        color: rgba(255, 255, 255, 0.95);
        max-width: 700px;
        margin: 0 auto 48px;
        line-height: 1.6;
      }
      
      .cta-button {
        background: #ffffff;
        color: ${brand.primary};
        padding: 18px 44px;
        font-size: 1.0625rem;
        font-weight: 700;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        transition: all 0.3s ease;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
      }
      
      .cta-button:hover {
        transform: translateY(-2px);
        box-shadow: 0 15px 40px rgba(0, 0, 0, 0.3);
      }
      
      .benefits {
        padding: 120px 0;
        background: #ffffff;
      }
      
      .features {
        padding: 120px 0;
        background: #f8fafc;
      }
      
      .section-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 700;
        text-align: center;
        margin-bottom: 64px;
        color: #1e293b;
      }
      
      .benefit-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 32px;
      }
      
      .benefit-card {
        background: #f8fafc;
        padding: 40px;
        border-radius: 16px;
        border: 2px solid #e2e8f0;
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .benefit-card:hover {
        border-color: ${brand.primary};
        box-shadow: 0 16px 48px rgba(0, 0, 0, 0.1);
        transform: translateY(-8px);
      }
      
      .benefit-icon {
        color: ${brand.primary};
        margin-bottom: 24px;
      }
      
      .benefit-title {
        font-size: 1.5rem;
        font-weight: 700;
        margin-bottom: 12px;
        color: #1e293b;
      }
      
      .benefit-description {
        color: #64748b;
        line-height: 1.7;
      }
      
      .feature-list {
        max-width: 900px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
      }
      
      .feature-item {
        display: flex;
        gap: 24px;
        align-items: flex-start;
        padding: 32px;
        background: #ffffff;
        border-radius: 12px;
        border: 2px solid #e2e8f0;
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .feature-item:hover {
        border-color: ${brand.primary};
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08);
      }
      
      .feature-icon {
        color: ${brand.primary};
        flex-shrink: 0;
      }
      
      .feature-title {
        font-size: 1.25rem;
        font-weight: 700;
        margin-bottom: 8px;
        color: #1e293b;
      }
      
      .feature-description {
        color: #64748b;
        line-height: 1.7;
      }
      
      .form-section {
        padding: 120px 0;
        background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
      }
      
      .form-wrapper {
        max-width: 600px;
        margin: 0 auto;
      }
      
      .form-header {
        text-align: center;
        margin-bottom: 48px;
      }
      
      .form-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 700;
        margin-bottom: 16px;
        color: #1e293b;
      }
      
      .form-subheading {
        font-size: 1.125rem;
        color: #64748b;
      }
      
      .lead-form {
        background: #ffffff;
        padding: 48px;
        border-radius: 20px;
        box-shadow: 0 24px 72px rgba(0, 0, 0, 0.12);
        border: 2px solid #e2e8f0;
      }
      
      .form-group {
        margin-bottom: 24px;
      }
      
      .form-group label {
        display: block;
        margin-bottom: 8px;
        color: #1e293b;
        font-weight: 600;
        font-size: 0.9375rem;
      }
      
      .form-group input {
        width: 100%;
        padding: 16px;
        border: 2px solid #e2e8f0;
        border-radius: 10px;
        font-size: 1rem;
        transition: all 0.2s ease;
        font-family: var(--font-body);
      }
      
      .form-group input:focus {
        outline: none;
        border-color: ${brand.primary};
        box-shadow: 0 0 0 4px ${brand.primary}15;
      }
      
      .submit-button {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        background: ${brand.primary};
        color: #ffffff;
        padding: 18px;
        border: none;
        border-radius: 10px;
        font-size: 1.125rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.3s ease;
        font-family: var(--font-display);
      }
      
      .submit-button:hover:not(:disabled) {
        background: ${brand.secondary};
        transform: translateY(-2px);
        box-shadow: 0 12px 32px ${brand.primary}40;
      }
      
      .submit-button:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
      
      @media (max-width: 768px) {
        .hero { min-height: 75vh; }
        .benefits, .features, .form-section { padding: 80px 0; }
        .lead-form { padding: 32px 24px; }
        .benefit-grid { grid-template-columns: 1fr; }
      }
    `,
    
    momentum: `
      /* Momentum Template - Modern & Vibrant */
      body { 
        background: #ffffff; 
        color: #1a1a1a;
      }
      
      .hero {
        min-height: 95vh;
        display: flex;
        align-items: center;
        background: linear-gradient(135deg, ${brand.primary}15 0%, ${brand.secondary}15 100%);
        position: relative;
        overflow: hidden;
      }
      
      .hero-background {
        position: absolute;
        inset: 0;
        background: 
          radial-gradient(circle at 30% 20%, ${brand.primary}20 0%, transparent 50%),
          radial-gradient(circle at 70% 80%, ${brand.secondary}20 0%, transparent 50%);
        animation: float 6s ease-in-out infinite;
      }
      
      .hero-content {
        position: relative;
        z-index: 10;
        text-align: center;
        animation: fadeInUp 1s ease-out;
      }
      
      .hero-headline {
        font-family: var(--font-display);
        font-size: clamp(2.5rem, 7vw, 5rem);
        font-weight: 800;
        line-height: 1.1;
        margin-bottom: 24px;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        animation: gradient 3s ease infinite;
        background-size: 200% 200%;
      }
      
      .hero-subheadline {
        font-size: clamp(1.125rem, 2.5vw, 1.5rem);
        color: #4a4a4a;
        max-width: 700px;
        margin: 0 auto 48px;
        line-height: 1.6;
      }
      
      .cta-button {
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        color: #ffffff;
        padding: 20px 50px;
        font-size: 1.125rem;
        font-weight: 700;
        border: none;
        border-radius: 50px;
        cursor: pointer;
        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        box-shadow: 0 10px 40px ${brand.primary}40;
        animation: float 3s ease-in-out infinite;
      }
      
      .cta-button:hover {
        transform: translateY(-4px) scale(1.05);
        box-shadow: 0 20px 60px ${brand.primary}60;
      }
      
      .benefits {
        padding: 120px 0;
        background: #ffffff;
      }
      
      .features {
        padding: 120px 0;
        background: linear-gradient(180deg, #ffffff 0%, ${brand.primary}05 100%);
      }
      
      .section-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 5vw, 3.5rem);
        font-weight: 800;
        text-align: center;
        margin-bottom: 72px;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }
      
      .benefit-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 32px;
      }
      
      .benefit-card {
        background: linear-gradient(135deg, #ffffff 0%, ${brand.primary}05 100%);
        padding: 40px;
        border-radius: 24px;
        border: 2px solid transparent;
        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        animation: fadeInUp 0.6s ease-out both;
        position: relative;
        overflow: hidden;
      }
      
      .benefit-card::before {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        opacity: 0;
        transition: opacity 0.4s ease;
        border-radius: 24px;
      }
      
      .benefit-card:hover {
        transform: translateY(-12px) rotate(1deg);
        box-shadow: 0 24px 72px ${brand.primary}30;
      }
      
      .benefit-card:hover::before {
        opacity: 0.05;
      }
      
      .benefit-icon {
        color: ${brand.primary};
        margin-bottom: 24px;
        position: relative;
        z-index: 1;
      }
      
      .benefit-title {
        font-size: 1.5rem;
        font-weight: 700;
        margin-bottom: 12px;
        color: #1a1a1a;
        position: relative;
        z-index: 1;
      }
      
      .benefit-description {
        color: #666666;
        line-height: 1.7;
        position: relative;
        z-index: 1;
      }
      
      .feature-list {
        max-width: 900px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
      }
      
      .feature-item {
        display: flex;
        gap: 24px;
        align-items: flex-start;
        padding: 32px;
        background: #ffffff;
        border-radius: 20px;
        border: 2px solid ${brand.primary}20;
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .feature-item:hover {
        border-color: ${brand.primary};
        box-shadow: 0 16px 48px ${brand.primary}20;
        transform: translateX(12px);
      }
      
      .feature-icon {
        color: ${brand.primary};
        flex-shrink: 0;
      }
      
      .feature-title {
        font-size: 1.25rem;
        font-weight: 700;
        margin-bottom: 8px;
        color: #1a1a1a;
      }
      
      .feature-description {
        color: #666666;
        line-height: 1.7;
      }
      
      .form-section {
        padding: 120px 0;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        position: relative;
        overflow: hidden;
      }
      
      .form-section::before {
        content: '';
        position: absolute;
        inset: 0;
        background: 
          radial-gradient(circle at 20% 30%, rgba(255,255,255,0.1) 0%, transparent 50%),
          radial-gradient(circle at 80% 70%, rgba(255,255,255,0.1) 0%, transparent 50%);
        animation: float 8s ease-in-out infinite;
      }
      
      .form-wrapper {
        max-width: 600px;
        margin: 0 auto;
        position: relative;
        z-index: 10;
      }
      
      .form-header {
        text-align: center;
        margin-bottom: 48px;
      }
      
      .form-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 5vw, 3.5rem);
        font-weight: 800;
        margin-bottom: 16px;
        color: #ffffff;
      }
      
      .form-subheading {
        font-size: 1.125rem;
        color: rgba(255, 255, 255, 0.95);
      }
      
      .lead-form {
        background: rgba(255, 255, 255, 0.98);
        backdrop-filter: blur(20px);
        padding: 48px;
        border-radius: 28px;
        box-shadow: 0 30px 90px rgba(0, 0, 0, 0.25);
      }
      
      .form-group {
        margin-bottom: 24px;
      }
      
      .form-group label {
        display: block;
        margin-bottom: 8px;
        color: #1a1a1a;
        font-weight: 600;
        font-size: 0.9375rem;
      }
      
      .form-group input {
        width: 100%;
        padding: 16px;
        border: 2px solid #e5e5e5;
        border-radius: 14px;
        font-size: 1rem;
        transition: all 0.3s ease;
        font-family: var(--font-body);
      }
      
      .form-group input:focus {
        outline: none;
        border-color: ${brand.primary};
        box-shadow: 0 0 0 4px ${brand.primary}20;
        transform: translateY(-2px);
      }
      
      .submit-button {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        color: #ffffff;
        padding: 18px;
        border: none;
        border-radius: 14px;
        font-size: 1.125rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        font-family: var(--font-display);
        box-shadow: 0 10px 30px ${brand.primary}40;
      }
      
      .submit-button:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow: 0 20px 50px ${brand.primary}60;
      }
      
      .submit-button:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
      
      @media (max-width: 768px) {
        .hero { min-height: 85vh; }
        .benefits, .features, .form-section { padding: 80px 0; }
        .lead-form { padding: 32px 24px; }
        .benefit-grid { grid-template-columns: 1fr; }
      }
    `,
    
    trust: `
      /* Trust Template - Professional & Trustworthy */
      body { background: #fafbfc; color: #1f2937; }
      
      .hero {
        min-height: 90vh;
        display: flex;
        align-items: center;
        background: linear-gradient(to right, ${brand.primary}, ${brand.secondary});
        padding: 100px 0;
      }
      
      .hero-background { display: none; }
      
      .hero-content {
        text-align: center;
        animation: fadeInUp 1s ease-out;
      }
      
      .hero-headline {
        font-family: var(--font-display);
        font-size: clamp(2.5rem, 6vw, 4.5rem);
        font-weight: 700;
        line-height: 1.2;
        margin-bottom: 24px;
        color: #ffffff;
      }
      
      .hero-subheadline {
        font-size: clamp(1.125rem, 2vw, 1.375rem);
        color: rgba(255, 255, 255, 0.95);
        max-width: 680px;
        margin: 0 auto 40px;
        line-height: 1.7;
      }
      
      .cta-button {
        background: #ffffff;
        color: ${brand.primary};
        padding: 18px 44px;
        font-size: 1.0625rem;
        font-weight: 700;
        border: none;
        border-radius: 10px;
        cursor: pointer;
        transition: all 0.3s ease;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
      }
      
      .cta-button:hover {
        transform: translateY(-2px);
        box-shadow: 0 15px 40px rgba(0, 0, 0, 0.2);
      }
      
      .benefits {
        padding: 120px 0;
        background: #ffffff;
      }
      
      .features {
        padding: 120px 0;
        background: #fafbfc;
      }
      
      .section-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 700;
        text-align: center;
        margin-bottom: 64px;
        color: #1f2937;
      }
      
      .benefit-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 32px;
      }
      
      .benefit-card {
        background: #ffffff;
        padding: 40px;
        border-radius: 16px;
        border: 2px solid #e5e7eb;
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .benefit-card:hover {
        border-color: ${brand.primary};
        box-shadow: 0 16px 48px rgba(0, 0, 0, 0.08);
        transform: translateY(-8px);
      }
      
      .benefit-icon {
        color: ${brand.primary};
        margin-bottom: 24px;
      }
      
      .benefit-title {
        font-size: 1.5rem;
        font-weight: 700;
        margin-bottom: 12px;
        color: #1f2937;
      }
      
      .benefit-description {
        color: #6b7280;
        line-height: 1.7;
      }
      
      .feature-list {
        max-width: 900px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
      }
      
      .feature-item {
        display: flex;
        gap: 24px;
        align-items: flex-start;
        padding: 32px;
        background: #ffffff;
        border-radius: 14px;
        border: 2px solid #e5e7eb;
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .feature-item:hover {
        border-color: ${brand.primary};
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08);
      }
      
      .feature-icon {
        color: ${brand.primary};
        flex-shrink: 0;
      }
      
      .feature-title {
        font-size: 1.25rem;
        font-weight: 700;
        margin-bottom: 8px;
        color: #1f2937;
      }
      
      .feature-description {
        color: #6b7280;
        line-height: 1.7;
      }
      
      .form-section {
        padding: 120px 0;
        background: #f9fafb;
      }
      
      .form-wrapper {
        max-width: 600px;
        margin: 0 auto;
      }
      
      .form-header {
        text-align: center;
        margin-bottom: 48px;
      }
      
      .form-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 700;
        margin-bottom: 16px;
        color: #1f2937;
      }
      
      .form-subheading {
        font-size: 1.125rem;
        color: #6b7280;
      }
      
      .lead-form {
        background: #ffffff;
        padding: 48px;
        border-radius: 20px;
        box-shadow: 0 24px 72px rgba(0, 0, 0, 0.1);
        border: 2px solid #e5e7eb;
      }
      
      .form-group {
        margin-bottom: 24px;
      }
      
      .form-group label {
        display: block;
        margin-bottom: 8px;
        color: #1f2937;
        font-weight: 600;
        font-size: 0.9375rem;
      }
      
      .form-group input {
        width: 100%;
        padding: 16px;
        border: 2px solid #e5e7eb;
        border-radius: 10px;
        font-size: 1rem;
        transition: all 0.2s ease;
        font-family: var(--font-body);
      }
      
      .form-group input:focus {
        outline: none;
        border-color: ${brand.primary};
        box-shadow: 0 0 0 4px ${brand.primary}15;
      }
      
      .submit-button {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        background: ${brand.primary};
        color: #ffffff;
        padding: 18px;
        border: none;
        border-radius: 10px;
        font-size: 1.125rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.3s ease;
        font-family: var(--font-display);
      }
      
      .submit-button:hover:not(:disabled) {
        background: ${brand.secondary};
        transform: translateY(-2px);
        box-shadow: 0 12px 32px ${brand.primary}40;
      }
      
      .submit-button:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
      
      @media (max-width: 768px) {
        .hero { padding: 80px 0; min-height: 80vh; }
        .benefits, .features, .form-section { padding: 80px 0; }
        .lead-form { padding: 32px 24px; }
        .benefit-grid { grid-template-columns: 1fr; }
      }
    `,
    
    convert: `
      /* Convert Template - E-commerce Focus */
      body { background: #ffffff; color: #1a1a1a; }
      
      .hero {
        min-height: 90vh;
        display: flex;
        align-items: center;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        position: relative;
        overflow: hidden;
      }
      
      .hero-background {
        position: absolute;
        inset: 0;
        opacity: 0.1;
        background: repeating-linear-gradient(
          45deg,
          transparent,
          transparent 20px,
          #ffffff 20px,
          #ffffff 40px
        );
      }
      
      .hero-content {
        position: relative;
        z-index: 10;
        text-align: center;
        animation: fadeInUp 1s ease-out;
      }
      
      .hero-headline {
        font-family: var(--font-display);
        font-size: clamp(2.5rem, 6vw, 5rem);
        font-weight: 900;
        line-height: 1.1;
        margin-bottom: 24px;
        color: #ffffff;
        text-transform: uppercase;
        letter-spacing: -0.02em;
      }
      
      .hero-subheadline {
        font-size: clamp(1.125rem, 2vw, 1.5rem);
        color: rgba(255, 255, 255, 0.95);
        max-width: 700px;
        margin: 0 auto 48px;
        line-height: 1.6;
      }
      
      .cta-button {
        background: #ffffff;
        color: ${brand.primary};
        padding: 20px 50px;
        font-size: 1.25rem;
        font-weight: 900;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        transition: all 0.3s ease;
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      
      .cta-button:hover {
        transform: translateY(-4px) scale(1.05);
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);
      }
      
      .benefits {
        padding: 120px 0;
        background: #fafafa;
      }
      
      .features {
        padding: 120px 0;
        background: #ffffff;
      }
      
      .section-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 900;
        text-align: center;
        margin-bottom: 64px;
        color: #1a1a1a;
        text-transform: uppercase;
      }
      
      .benefit-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 32px;
      }
      
      .benefit-card {
        background: #ffffff;
        padding: 40px;
        border-radius: 8px;
        border: 3px solid #e5e5e5;
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .benefit-card:hover {
        border-color: ${brand.primary};
        box-shadow: 0 16px 48px rgba(0, 0, 0, 0.12);
        transform: translateY(-8px);
      }
      
      .benefit-icon {
        color: ${brand.primary};
        margin-bottom: 24px;
      }
      
      .benefit-title {
        font-size: 1.5rem;
        font-weight: 900;
        margin-bottom: 12px;
        color: #1a1a1a;
        text-transform: uppercase;
      }
      
      .benefit-description {
        color: #666666;
        line-height: 1.7;
        font-size: 1.0625rem;
      }
      
      .feature-list {
        max-width: 900px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
      }
      
      .feature-item {
        display: flex;
        gap: 24px;
        align-items: flex-start;
        padding: 32px;
        background: #fafafa;
        border-radius: 8px;
        border: 3px solid #e5e5e5;
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .feature-item:hover {
        border-color: ${brand.primary};
        background: #ffffff;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.1);
      }
      
      .feature-icon {
        color: ${brand.primary};
        flex-shrink: 0;
        font-weight: 900;
      }
      
      .feature-title {
        font-size: 1.25rem;
        font-weight: 900;
        margin-bottom: 8px;
        color: #1a1a1a;
      }
      
      .feature-description {
        color: #666666;
        line-height: 1.7;
      }
      
      .form-section {
        padding: 120px 0;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        position: relative;
      }
      
      .form-wrapper {
        max-width: 600px;
        margin: 0 auto;
      }
      
      .form-header {
        text-align: center;
        margin-bottom: 48px;
      }
      
      .form-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 900;
        margin-bottom: 16px;
        color: #ffffff;
        text-transform: uppercase;
      }
      
      .form-subheading {
        font-size: 1.25rem;
        color: rgba(255, 255, 255, 0.95);
        font-weight: 600;
      }
      
      .lead-form {
        background: #ffffff;
        padding: 48px;
        border-radius: 16px;
        box-shadow: 0 30px 90px rgba(0, 0, 0, 0.3);
        border: 4px solid rgba(255, 255, 255, 0.3);
      }
      
      .form-group {
        margin-bottom: 24px;
      }
      
      .form-group label {
        display: block;
        margin-bottom: 8px;
        color: #1a1a1a;
        font-weight: 700;
        font-size: 0.9375rem;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      
      .form-group input {
        width: 100%;
        padding: 16px;
        border: 3px solid #e5e5e5;
        border-radius: 8px;
        font-size: 1rem;
        transition: all 0.2s ease;
        font-family: var(--font-body);
      }
      
      .form-group input:focus {
        outline: none;
        border-color: ${brand.primary};
        box-shadow: 0 0 0 4px ${brand.primary}20;
      }
      
      .submit-button {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        background: ${brand.primary};
        color: #ffffff;
        padding: 20px;
        border: none;
        border-radius: 8px;
        font-size: 1.25rem;
        font-weight: 900;
        cursor: pointer;
        transition: all 0.3s ease;
        font-family: var(--font-display);
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      
      .submit-button:hover:not(:disabled) {
        background: ${brand.secondary};
        transform: translateY(-2px);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.3);
      }
      
      .submit-button:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
      
      @media (max-width: 768px) {
        .hero { min-height: 80vh; }
        .benefits, .features, .form-section { padding: 80px 0; }
        .lead-form { padding: 32px 24px; }
        .benefit-grid { grid-template-columns: 1fr; }
      }
    `,
    
    authority: `
      /* Authority Template - Expert Positioning */
      body { background: #fafafa; color: #1a1a1a; }
      
      .hero {
        min-height: 90vh;
        display: flex;
        align-items: center;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        position: relative;
        overflow: hidden;
      }
      
      .hero-background {
        position: absolute;
        inset: 0;
        background: 
          radial-gradient(circle at 25% 25%, rgba(255,255,255,0.1) 0%, transparent 50%),
          radial-gradient(circle at 75% 75%, rgba(255,255,255,0.1) 0%, transparent 50%);
      }
      
      .hero-content {
        position: relative;
        z-index: 10;
        text-align: center;
        animation: fadeInUp 1s ease-out;
      }
      
      .hero-headline {
        font-family: var(--font-display);
        font-size: clamp(2.5rem, 6vw, 4.5rem);
        font-weight: 700;
        line-height: 1.15;
        margin-bottom: 24px;
        color: #ffffff;
      }
      
      .hero-subheadline {
        font-size: clamp(1.125rem, 2vw, 1.5rem);
        color: rgba(255, 255, 255, 0.95);
        max-width: 700px;
        margin: 0 auto 48px;
        line-height: 1.65;
      }
      
      .cta-button {
        background: #ffffff;
        color: ${brand.primary};
        padding: 18px 48px;
        font-size: 1.125rem;
        font-weight: 700;
        border: none;
        border-radius: 50px;
        cursor: pointer;
        transition: all 0.3s ease;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
      }
      
      .cta-button:hover {
        transform: translateY(-2px);
        box-shadow: 0 15px 50px rgba(0, 0, 0, 0.3);
      }
      
      .benefits {
        padding: 120px 0;
        background: #ffffff;
      }
      
      .features {
        padding: 120px 0;
        background: #fafafa;
      }
      
      .section-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 700;
        text-align: center;
        margin-bottom: 64px;
        color: #1a1a1a;
      }
      
      .benefit-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 32px;
      }
      
      .benefit-card {
        background: linear-gradient(135deg, #ffffff 0%, ${brand.primary}05 100%);
        padding: 40px;
        border-radius: 20px;
        border: 2px solid #e5e5e5;
        transition: all 0.4s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .benefit-card:hover {
        border-color: ${brand.primary};
        box-shadow: 0 20px 60px ${brand.primary}20;
        transform: translateY(-8px);
      }
      
      .benefit-icon {
        color: ${brand.primary};
        margin-bottom: 24px;
      }
      
      .benefit-title {
        font-size: 1.5rem;
        font-weight: 700;
        margin-bottom: 12px;
        color: #1a1a1a;
      }
      
      .benefit-description {
        color: #666666;
        line-height: 1.7;
      }
      
      .feature-list {
        max-width: 900px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
      }
      
      .feature-item {
        display: flex;
        gap: 24px;
        align-items: flex-start;
        padding: 32px;
        background: #ffffff;
        border-radius: 16px;
        border: 2px solid #e5e5e5;
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .feature-item:hover {
        border-color: ${brand.primary};
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.08);
      }
      
      .feature-icon {
        color: ${brand.primary};
        flex-shrink: 0;
      }
      
      .feature-title {
        font-size: 1.25rem;
        font-weight: 700;
        margin-bottom: 8px;
        color: #1a1a1a;
      }
      
      .feature-description {
        color: #666666;
        line-height: 1.7;
      }
      
      .form-section {
        padding: 120px 0;
        background: linear-gradient(135deg, #fafafa 0%, #f0f0f0 100%);
      }
      
      .form-wrapper {
        max-width: 600px;
        margin: 0 auto;
      }
      
      .form-header {
        text-align: center;
        margin-bottom: 48px;
      }
      
      .form-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 4vw, 3rem);
        font-weight: 700;
        margin-bottom: 16px;
        color: #1a1a1a;
      }
      
      .form-subheading {
        font-size: 1.125rem;
        color: #666666;
      }
      
      .lead-form {
        background: #ffffff;
        padding: 48px;
        border-radius: 24px;
        box-shadow: 0 24px 72px rgba(0, 0, 0, 0.12);
        border: 2px solid #e5e5e5;
      }
      
      .form-group {
        margin-bottom: 24px;
      }
      
      .form-group label {
        display: block;
        margin-bottom: 8px;
        color: #1a1a1a;
        font-weight: 600;
        font-size: 0.9375rem;
      }
      
      .form-group input {
        width: 100%;
        padding: 16px;
        border: 2px solid #e5e5e5;
        border-radius: 12px;
        font-size: 1rem;
        transition: all 0.2s ease;
        font-family: var(--font-body);
      }
      
      .form-group input:focus {
        outline: none;
        border-color: ${brand.primary};
        box-shadow: 0 0 0 4px ${brand.primary}15;
      }
      
      .submit-button {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        background: linear-gradient(135deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        color: #ffffff;
        padding: 18px;
        border: none;
        border-radius: 12px;
        font-size: 1.125rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.3s ease;
        font-family: var(--font-display);
      }
      
      .submit-button:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow: 0 12px 32px ${brand.primary}40;
      }
      
      .submit-button:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
      
      @media (max-width: 768px) {
        .hero { min-height: 80vh; }
        .benefits, .features, .form-section { padding: 80px 0; }
        .lead-form { padding: 32px 24px; }
        .benefit-grid { grid-template-columns: 1fr; }
      }
    `,
    
    velocity: `
      /* Velocity Template - Startup & Tech */
      body { background: #0f172a; color: #ffffff; }
      
      .hero {
        min-height: 100vh;
        display: flex;
        align-items: center;
        background: #0f172a;
        position: relative;
        overflow: hidden;
      }
      
      .hero-background {
        position: absolute;
        inset: 0;
        background: 
          radial-gradient(circle at 30% 30%, ${brand.primary}25 0%, transparent 50%),
          radial-gradient(circle at 70% 70%, ${brand.secondary}25 0%, transparent 50%),
          linear-gradient(180deg, transparent 0%, #0f172a 100%);
      }
      
      .hero-content {
        position: relative;
        z-index: 10;
        text-align: center;
        animation: fadeInUp 1s ease-out;
      }
      
      .hero-headline {
        font-family: var(--font-display);
        font-size: clamp(2.5rem, 7vw, 5.5rem);
        font-weight: 800;
        line-height: 1.1;
        margin-bottom: 24px;
        background: linear-gradient(135deg, #ffffff 0%, ${brand.secondary} 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }
      
      .hero-subheadline {
        font-size: clamp(1.125rem, 2.5vw, 1.5rem);
        color: rgba(255, 255, 255, 0.8);
        max-width: 720px;
        margin: 0 auto 48px;
        line-height: 1.6;
      }
      
      .cta-button {
        background: ${brand.primary};
        color: #ffffff;
        padding: 20px 50px;
        font-size: 1.125rem;
        font-weight: 700;
        border: 2px solid ${brand.primary};
        border-radius: 12px;
        cursor: pointer;
        transition: all 0.3s ease;
        box-shadow: 0 0 40px ${brand.primary}40;
      }
      
      .cta-button:hover {
        background: transparent;
        border-color: ${brand.secondary};
        box-shadow: 0 0 60px ${brand.secondary}60;
        transform: translateY(-2px);
      }
      
      .benefits {
        padding: 120px 0;
        background: #0f172a;
      }
      
      .features {
        padding: 120px 0;
        background: #1e293b;
      }
      
      .section-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 5vw, 3.5rem);
        font-weight: 800;
        text-align: center;
        margin-bottom: 72px;
        background: linear-gradient(135deg, #ffffff 0%, ${brand.secondary} 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
      }
      
      .benefit-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 32px;
      }
      
      .benefit-card {
        background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
        padding: 40px;
        border-radius: 20px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        transition: all 0.4s ease;
        animation: fadeInUp 0.6s ease-out both;
        position: relative;
        overflow: hidden;
      }
      
      .benefit-card::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 3px;
        background: linear-gradient(90deg, ${brand.primary} 0%, ${brand.secondary} 100%);
        opacity: 0;
        transition: opacity 0.4s ease;
      }
      
      .benefit-card:hover {
        border-color: ${brand.primary}60;
        box-shadow: 0 20px 60px ${brand.primary}20;
        transform: translateY(-8px);
      }
      
      .benefit-card:hover::before {
        opacity: 1;
      }
      
      .benefit-icon {
        color: ${brand.primary};
        margin-bottom: 24px;
      }
      
      .benefit-title {
        font-size: 1.5rem;
        font-weight: 700;
        margin-bottom: 12px;
        color: #ffffff;
      }
      
      .benefit-description {
        color: rgba(255, 255, 255, 0.7);
        line-height: 1.7;
      }
      
      .feature-list {
        max-width: 900px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
      }
      
      .feature-item {
        display: flex;
        gap: 24px;
        align-items: flex-start;
        padding: 32px;
        background: #0f172a;
        border-radius: 16px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        transition: all 0.3s ease;
        animation: fadeInUp 0.6s ease-out both;
      }
      
      .feature-item:hover {
        border-color: ${brand.primary}40;
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
      }
      
      .feature-icon {
        color: ${brand.primary};
        flex-shrink: 0;
      }
      
      .feature-title {
        font-size: 1.25rem;
        font-weight: 700;
        margin-bottom: 8px;
        color: #ffffff;
      }
      
      .feature-description {
        color: rgba(255, 255, 255, 0.7);
        line-height: 1.7;
      }
      
      .form-section {
        padding: 120px 0;
        background: ${brand.primary};
        position: relative;
        overflow: hidden;
      }
      
      .form-section::before {
        content: '';
        position: absolute;
        inset: 0;
        background: 
          radial-gradient(circle at 30% 40%, rgba(255,255,255,0.1) 0%, transparent 50%),
          radial-gradient(circle at 70% 60%, rgba(255,255,255,0.1) 0%, transparent 50%);
      }
      
      .form-wrapper {
        max-width: 600px;
        margin: 0 auto;
        position: relative;
        z-index: 10;
      }
      
      .form-header {
        text-align: center;
        margin-bottom: 48px;
      }
      
      .form-heading {
        font-family: var(--font-display);
        font-size: clamp(2rem, 5vw, 3.5rem);
        font-weight: 800;
        margin-bottom: 16px;
        color: #ffffff;
      }
      
      .form-subheading {
        font-size: 1.125rem;
        color: rgba(255, 255, 255, 0.95);
      }
      
      .lead-form {
        background: rgba(15, 23, 42, 0.95);
        backdrop-filter: blur(20px);
        padding: 48px;
        border-radius: 24px;
        box-shadow: 0 30px 90px rgba(0, 0, 0, 0.4);
        border: 1px solid rgba(255, 255, 255, 0.1);
      }
      
      .form-group {
        margin-bottom: 24px;
      }
      
      .form-group label {
        display: block;
        margin-bottom: 8px;
        color: #ffffff;
        font-weight: 600;
        font-size: 0.9375rem;
      }
      
      .form-group input {
        width: 100%;
        padding: 16px;
        border: 2px solid rgba(255, 255, 255, 0.1);
        border-radius: 12px;
        font-size: 1rem;
        transition: all 0.3s ease;
        font-family: var(--font-body);
        background: rgba(255, 255, 255, 0.05);
        color: #ffffff;
      }
      
      .form-group input::placeholder {
        color: rgba(255, 255, 255, 0.4);
      }
      
      .form-group input:focus {
        outline: none;
        border-color: ${brand.secondary};
        box-shadow: 0 0 0 4px ${brand.secondary}20;
        background: rgba(255, 255, 255, 0.08);
      }
      
      .submit-button {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        background: linear-gradient(135deg, ${brand.secondary} 0%, ${brand.primary} 100%);
        color: #ffffff;
        padding: 18px;
        border: none;
        border-radius: 12px;
        font-size: 1.125rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.3s ease;
        font-family: var(--font-display);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
      }
      
      .submit-button:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
      }
      
      .submit-button:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
      
      @media (max-width: 768px) {
        .hero { min-height: 90vh; }
        .benefits, .features, .form-section { padding: 80px 0; }
        .lead-form { padding: 32px 24px; }
        .benefit-grid { grid-template-columns: 1fr; }
      }
    `
  };

  return baseStyles + (templateSpecificStyles[templateId] || templateSpecificStyles.apex);
}