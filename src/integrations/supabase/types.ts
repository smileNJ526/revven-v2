export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      activity_feed: {
        Row: {
          created_at: string
          event_data: Json
          event_type: string
          id: string
          is_public: boolean
          user_id: string
        }
        Insert: {
          created_at?: string
          event_data?: Json
          event_type: string
          id?: string
          is_public?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          event_data?: Json
          event_type?: string
          id?: string
          is_public?: boolean
          user_id?: string
        }
        Relationships: []
      }
      ai_job_owners: {
        Row: {
          created_at: string
          kind: string
          request_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          kind?: string
          request_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          kind?: string
          request_id?: string
          user_id?: string
        }
        Relationships: []
      }
      auth_users_audit: {
        Row: {
          application_name: string | null
          client_addr: unknown
          db_user: string
          event: string
          id: number
          new_row: Json | null
          occurred_at: string
          old_row: Json | null
          session_user_name: string
          txid: number
          user_id: string | null
        }
        Insert: {
          application_name?: string | null
          client_addr?: unknown
          db_user?: string
          event: string
          id?: number
          new_row?: Json | null
          occurred_at?: string
          old_row?: Json | null
          session_user_name?: string
          txid?: number
          user_id?: string | null
        }
        Update: {
          application_name?: string | null
          client_addr?: unknown
          db_user?: string
          event?: string
          id?: number
          new_row?: Json | null
          occurred_at?: string
          old_row?: Json | null
          session_user_name?: string
          txid?: number
          user_id?: string | null
        }
        Relationships: []
      }
      badges: {
        Row: {
          category: string
          created_at: string
          description: string
          icon: string
          id: string
          is_secret: boolean
          name: string
          rarity: string
          requirement_type: string
          requirement_value: number
          xp_reward: number
        }
        Insert: {
          category: string
          created_at?: string
          description: string
          icon: string
          id?: string
          is_secret?: boolean
          name: string
          rarity?: string
          requirement_type: string
          requirement_value?: number
          xp_reward?: number
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          icon?: string
          id?: string
          is_secret?: boolean
          name?: string
          rarity?: string
          requirement_type?: string
          requirement_value?: number
          xp_reward?: number
        }
        Relationships: []
      }
      brand_voice_responses: {
        Row: {
          answered_at: string
          audio_url: string | null
          brand_voice_id: string
          id: string
          question_id: number
          question_text: string
          response_method: string | null
          response_text: string | null
        }
        Insert: {
          answered_at?: string
          audio_url?: string | null
          brand_voice_id: string
          id?: string
          question_id: number
          question_text: string
          response_method?: string | null
          response_text?: string | null
        }
        Update: {
          answered_at?: string
          audio_url?: string | null
          brand_voice_id?: string
          id?: string
          question_id?: number
          question_text?: string
          response_method?: string | null
          response_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_voice_responses_brand_voice_id_fkey"
            columns: ["brand_voice_id"]
            isOneToOne: false
            referencedRelation: "brand_voices"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_voices: {
        Row: {
          completion_percentage: number
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
          version: string
        }
        Insert: {
          completion_percentage?: number
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
          version?: string
        }
        Update: {
          completion_percentage?: number
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      campaign_emails: {
        Row: {
          body_html: string | null
          body_plain: string | null
          campaign_id: string
          conversion_score: number | null
          created_at: string
          engagement_score: number | null
          id: string
          is_primary_variant: boolean | null
          preview_text: string | null
          readability_score: number | null
          sequence_order: number
          subject_line: string | null
          updated_at: string
          variant_label: string | null
        }
        Insert: {
          body_html?: string | null
          body_plain?: string | null
          campaign_id: string
          conversion_score?: number | null
          created_at?: string
          engagement_score?: number | null
          id?: string
          is_primary_variant?: boolean | null
          preview_text?: string | null
          readability_score?: number | null
          sequence_order?: number
          subject_line?: string | null
          updated_at?: string
          variant_label?: string | null
        }
        Update: {
          body_html?: string | null
          body_plain?: string | null
          campaign_id?: string
          conversion_score?: number | null
          created_at?: string
          engagement_score?: number | null
          id?: string
          is_primary_variant?: boolean | null
          preview_text?: string | null
          readability_score?: number | null
          sequence_order?: number
          subject_line?: string | null
          updated_at?: string
          variant_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_emails_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          ab_testing_options: Json | null
          audience_description: string | null
          business_description: string | null
          business_name: string | null
          business_website: string | null
          call_to_action: string | null
          campaign_type: string
          copywriting_framework: string | null
          created_at: string
          differentiation: Json | null
          email_goal: string | null
          email_type: string | null
          emotional_intensity: string | null
          formality_level: string | null
          funnel_context: Json | null
          id: string
          is_draft: boolean | null
          kb_id: string | null
          key_differentiation: string | null
          main_message: string | null
          main_objection: string | null
          name: string
          personalization_level: string | null
          psychological_triggers: Json | null
          settings: Json | null
          specific_objections: Json | null
          status: string
          target_audience: string | null
          target_product: string | null
          transformation_timeline: Json | null
          updated_at: string
          user_id: string
          voice_examples: Json | null
          voice_tone: string | null
          workspace_id: string | null
        }
        Insert: {
          ab_testing_options?: Json | null
          audience_description?: string | null
          business_description?: string | null
          business_name?: string | null
          business_website?: string | null
          call_to_action?: string | null
          campaign_type?: string
          copywriting_framework?: string | null
          created_at?: string
          differentiation?: Json | null
          email_goal?: string | null
          email_type?: string | null
          emotional_intensity?: string | null
          formality_level?: string | null
          funnel_context?: Json | null
          id?: string
          is_draft?: boolean | null
          kb_id?: string | null
          key_differentiation?: string | null
          main_message?: string | null
          main_objection?: string | null
          name: string
          personalization_level?: string | null
          psychological_triggers?: Json | null
          settings?: Json | null
          specific_objections?: Json | null
          status?: string
          target_audience?: string | null
          target_product?: string | null
          transformation_timeline?: Json | null
          updated_at?: string
          user_id: string
          voice_examples?: Json | null
          voice_tone?: string | null
          workspace_id?: string | null
        }
        Update: {
          ab_testing_options?: Json | null
          audience_description?: string | null
          business_description?: string | null
          business_name?: string | null
          business_website?: string | null
          call_to_action?: string | null
          campaign_type?: string
          copywriting_framework?: string | null
          created_at?: string
          differentiation?: Json | null
          email_goal?: string | null
          email_type?: string | null
          emotional_intensity?: string | null
          formality_level?: string | null
          funnel_context?: Json | null
          id?: string
          is_draft?: boolean | null
          kb_id?: string | null
          key_differentiation?: string | null
          main_message?: string | null
          main_objection?: string | null
          name?: string
          personalization_level?: string | null
          psychological_triggers?: Json | null
          settings?: Json | null
          specific_objections?: Json | null
          status?: string
          target_audience?: string | null
          target_product?: string | null
          transformation_timeline?: Json | null
          updated_at?: string
          user_id?: string
          voice_examples?: Json | null
          voice_tone?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_kb_id_fkey"
            columns: ["kb_id"]
            isOneToOne: false
            referencedRelation: "knowledge_bases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_progress: {
        Row: {
          challenge_id: string
          completed_at: string | null
          created_at: string
          current_value: number
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          challenge_id: string
          completed_at?: string | null
          created_at?: string
          current_value?: number
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          challenge_id?: string
          completed_at?: string | null
          created_at?: string
          current_value?: number
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_progress_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          badge_id: string | null
          challenge_type: string
          created_at: string
          description: string
          ends_at: string
          id: string
          is_active: boolean
          starts_at: string
          target_type: string
          target_value: number
          title: string
          xp_reward: number
        }
        Insert: {
          badge_id?: string | null
          challenge_type: string
          created_at?: string
          description: string
          ends_at: string
          id?: string
          is_active?: boolean
          starts_at: string
          target_type: string
          target_value: number
          title: string
          xp_reward: number
        }
        Update: {
          badge_id?: string | null
          challenge_type?: string
          created_at?: string
          description?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          starts_at?: string
          target_type?: string
          target_value?: number
          title?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "challenges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_jobs: {
        Row: {
          completed_at: string | null
          conversation_id: string
          created_at: string
          error_message: string | null
          full_response: string | null
          id: string
          memories: Json | null
          messages: Json
          metadata: Json | null
          model: string
          partial_response: string | null
          started_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          conversation_id: string
          created_at?: string
          error_message?: string | null
          full_response?: string | null
          id?: string
          memories?: Json | null
          messages: Json
          metadata?: Json | null
          model: string
          partial_response?: string | null
          started_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          conversation_id?: string
          created_at?: string
          error_message?: string | null
          full_response?: string | null
          id?: string
          memories?: Json | null
          messages?: Json
          metadata?: Json | null
          model?: string
          partial_response?: string | null
          started_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_jobs_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_memory: {
        Row: {
          conversation_context: string | null
          created_at: string
          embedding: string | null
          id: string
          original_message_id: string
          summary: string
          user_id: string
        }
        Insert: {
          conversation_context?: string | null
          created_at?: string
          embedding?: string | null
          id?: string
          original_message_id: string
          summary: string
          user_id: string
        }
        Update: {
          conversation_context?: string | null
          created_at?: string
          embedding?: string | null
          id?: string
          original_message_id?: string
          summary?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_message"
            columns: ["original_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      coloring_book_projects: {
        Row: {
          allow_download: boolean
          author_name: string
          book_cover_url: string | null
          created_at: string
          generation_mode: string | null
          id: string
          is_public: boolean | null
          lora_trigger_phrase: string | null
          lora_url: string | null
          num_pages: number
          pages: Json | null
          share_slug: string | null
          size: string
          status: string
          theme: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          allow_download?: boolean
          author_name: string
          book_cover_url?: string | null
          created_at?: string
          generation_mode?: string | null
          id?: string
          is_public?: boolean | null
          lora_trigger_phrase?: string | null
          lora_url?: string | null
          num_pages?: number
          pages?: Json | null
          share_slug?: string | null
          size?: string
          status?: string
          theme: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_download?: boolean
          author_name?: string
          book_cover_url?: string | null
          created_at?: string
          generation_mode?: string | null
          id?: string
          is_public?: boolean | null
          lora_trigger_phrase?: string | null
          lora_url?: string | null
          num_pages?: number
          pages?: Json | null
          share_slug?: string | null
          size?: string
          status?: string
          theme?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      community_libraries: {
        Row: {
          featured: boolean | null
          id: string
          pack_id: string
          shared_at: string | null
          shared_by: string
          view_count: number | null
        }
        Insert: {
          featured?: boolean | null
          id?: string
          pack_id: string
          shared_at?: string | null
          shared_by: string
          view_count?: number | null
        }
        Update: {
          featured?: boolean | null
          id?: string
          pack_id?: string
          shared_at?: string | null
          shared_by?: string
          view_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "community_libraries_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "image_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          comments_count: number
          content: string
          created_at: string
          id: string
          image_urls: string[] | null
          is_pinned: boolean
          post_type: string
          reactions_count: number
          shares_count: number
          updated_at: string
          user_id: string
        }
        Insert: {
          comments_count?: number
          content: string
          created_at?: string
          id?: string
          image_urls?: string[] | null
          is_pinned?: boolean
          post_type?: string
          reactions_count?: number
          shares_count?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          comments_count?: number
          content?: string
          created_at?: string
          id?: string
          image_urls?: string[] | null
          is_pinned?: boolean
          post_type?: string
          reactions_count?: number
          shares_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      competitor_email_analysis: {
        Row: {
          analyzed_at: string | null
          copy_framework: string | null
          copy_quality_feedback: string | null
          copy_quality_score: number | null
          cta_count: number | null
          cta_feedback: string | null
          cta_primary: string | null
          cta_score: number | null
          effectiveness_score: number | null
          email_id: string
          emotional_triggers: Json | null
          hook_type: string | null
          id: string
          images_urls: Json | null
          key_insights: Json | null
          links_extracted: Json | null
          offer_detected: boolean | null
          offer_price: number | null
          offer_type: string | null
          overall_score: number | null
          proof_elements: Json | null
          recommendations: Json | null
          subject_line_feedback: string | null
          subject_line_score: number | null
          urgency_level: string | null
          voice_characteristics: Json | null
        }
        Insert: {
          analyzed_at?: string | null
          copy_framework?: string | null
          copy_quality_feedback?: string | null
          copy_quality_score?: number | null
          cta_count?: number | null
          cta_feedback?: string | null
          cta_primary?: string | null
          cta_score?: number | null
          effectiveness_score?: number | null
          email_id: string
          emotional_triggers?: Json | null
          hook_type?: string | null
          id?: string
          images_urls?: Json | null
          key_insights?: Json | null
          links_extracted?: Json | null
          offer_detected?: boolean | null
          offer_price?: number | null
          offer_type?: string | null
          overall_score?: number | null
          proof_elements?: Json | null
          recommendations?: Json | null
          subject_line_feedback?: string | null
          subject_line_score?: number | null
          urgency_level?: string | null
          voice_characteristics?: Json | null
        }
        Update: {
          analyzed_at?: string | null
          copy_framework?: string | null
          copy_quality_feedback?: string | null
          copy_quality_score?: number | null
          cta_count?: number | null
          cta_feedback?: string | null
          cta_primary?: string | null
          cta_score?: number | null
          effectiveness_score?: number | null
          email_id?: string
          emotional_triggers?: Json | null
          hook_type?: string | null
          id?: string
          images_urls?: Json | null
          key_insights?: Json | null
          links_extracted?: Json | null
          offer_detected?: boolean | null
          offer_price?: number | null
          offer_type?: string | null
          overall_score?: number | null
          proof_elements?: Json | null
          recommendations?: Json | null
          subject_line_feedback?: string | null
          subject_line_score?: number | null
          urgency_level?: string | null
          voice_characteristics?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "competitor_email_analysis_email_id_fkey"
            columns: ["email_id"]
            isOneToOne: true
            referencedRelation: "competitor_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      competitor_emails: {
        Row: {
          competitor_id: string
          created_at: string | null
          day_of_week: string | null
          external_email_id: string | null
          from_email: string | null
          from_name: string | null
          html_body: string | null
          id: string
          is_analyzed: boolean | null
          plain_text_body: string | null
          preview_text: string | null
          raw_file_url: string | null
          reading_level: number | null
          send_datetime: string
          subject_line: string
          time_of_day: string | null
          word_count: number | null
        }
        Insert: {
          competitor_id: string
          created_at?: string | null
          day_of_week?: string | null
          external_email_id?: string | null
          from_email?: string | null
          from_name?: string | null
          html_body?: string | null
          id?: string
          is_analyzed?: boolean | null
          plain_text_body?: string | null
          preview_text?: string | null
          raw_file_url?: string | null
          reading_level?: number | null
          send_datetime: string
          subject_line: string
          time_of_day?: string | null
          word_count?: number | null
        }
        Update: {
          competitor_id?: string
          created_at?: string | null
          day_of_week?: string | null
          external_email_id?: string | null
          from_email?: string | null
          from_name?: string | null
          html_body?: string | null
          id?: string
          is_analyzed?: boolean | null
          plain_text_body?: string | null
          preview_text?: string | null
          raw_file_url?: string | null
          reading_level?: number | null
          send_datetime?: string
          subject_line?: string
          time_of_day?: string | null
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "competitor_emails_competitor_id_fkey"
            columns: ["competitor_id"]
            isOneToOne: false
            referencedRelation: "competitors"
            referencedColumns: ["id"]
          },
        ]
      }
      competitor_funnel_pages: {
        Row: {
          analyzed_at: string | null
          competitor_id: string
          conversion_tactics: Json | null
          created_at: string | null
          cta_buttons: Json | null
          headline: string | null
          html_content: string | null
          id: string
          images_found: Json | null
          offer_details: Json | null
          page_structure: Json | null
          page_title: string | null
          page_type: string
          page_url: string
          price_points: Json | null
          scraped_content: string | null
          sequence_order: number
          subheadline: string | null
          updated_at: string | null
        }
        Insert: {
          analyzed_at?: string | null
          competitor_id: string
          conversion_tactics?: Json | null
          created_at?: string | null
          cta_buttons?: Json | null
          headline?: string | null
          html_content?: string | null
          id?: string
          images_found?: Json | null
          offer_details?: Json | null
          page_structure?: Json | null
          page_title?: string | null
          page_type?: string
          page_url: string
          price_points?: Json | null
          scraped_content?: string | null
          sequence_order?: number
          subheadline?: string | null
          updated_at?: string | null
        }
        Update: {
          analyzed_at?: string | null
          competitor_id?: string
          conversion_tactics?: Json | null
          created_at?: string | null
          cta_buttons?: Json | null
          headline?: string | null
          html_content?: string | null
          id?: string
          images_found?: Json | null
          offer_details?: Json | null
          page_structure?: Json | null
          page_title?: string | null
          page_type?: string
          page_url?: string
          price_points?: Json | null
          scraped_content?: string | null
          sequence_order?: number
          subheadline?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competitor_funnel_pages_competitor_id_fkey"
            columns: ["competitor_id"]
            isOneToOne: false
            referencedRelation: "competitors"
            referencedColumns: ["id"]
          },
        ]
      }
      competitor_optin_page_analysis: {
        Row: {
          analyzed_at: string | null
          competitor_id: string
          created_at: string | null
          cta_buttons: Json | null
          form_fields: Json | null
          headline: string | null
          html_content: string | null
          id: string
          images_found: Json | null
          page_structure: Json | null
          page_title: string | null
          page_url: string
          scraped_content: string | null
          social_proof: Json | null
          subheadline: string | null
          trust_elements: Json | null
          value_proposition: string | null
        }
        Insert: {
          analyzed_at?: string | null
          competitor_id: string
          created_at?: string | null
          cta_buttons?: Json | null
          form_fields?: Json | null
          headline?: string | null
          html_content?: string | null
          id?: string
          images_found?: Json | null
          page_structure?: Json | null
          page_title?: string | null
          page_url: string
          scraped_content?: string | null
          social_proof?: Json | null
          subheadline?: string | null
          trust_elements?: Json | null
          value_proposition?: string | null
        }
        Update: {
          analyzed_at?: string | null
          competitor_id?: string
          created_at?: string | null
          cta_buttons?: Json | null
          form_fields?: Json | null
          headline?: string | null
          html_content?: string | null
          id?: string
          images_found?: Json | null
          page_structure?: Json | null
          page_title?: string | null
          page_url?: string
          scraped_content?: string | null
          social_proof?: Json | null
          subheadline?: string | null
          trust_elements?: Json | null
          value_proposition?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competitor_optin_page_analysis_competitor_id_fkey"
            columns: ["competitor_id"]
            isOneToOne: true
            referencedRelation: "competitors"
            referencedColumns: ["id"]
          },
        ]
      }
      competitors: {
        Row: {
          avg_emails_per_week: number | null
          created_at: string | null
          first_email_date: string | null
          id: string
          industry: string | null
          is_active: boolean | null
          last_email_date: string | null
          monitoring_email: string
          most_common_send_day: string | null
          most_common_send_time: string | null
          name: string
          notes: string | null
          total_emails: number | null
          updated_at: string | null
          user_id: string
          voice_confidence_score: number | null
          voice_last_updated: string | null
          voice_prompt: string | null
          website: string | null
        }
        Insert: {
          avg_emails_per_week?: number | null
          created_at?: string | null
          first_email_date?: string | null
          id?: string
          industry?: string | null
          is_active?: boolean | null
          last_email_date?: string | null
          monitoring_email: string
          most_common_send_day?: string | null
          most_common_send_time?: string | null
          name: string
          notes?: string | null
          total_emails?: number | null
          updated_at?: string | null
          user_id: string
          voice_confidence_score?: number | null
          voice_last_updated?: string | null
          voice_prompt?: string | null
          website?: string | null
        }
        Update: {
          avg_emails_per_week?: number | null
          created_at?: string | null
          first_email_date?: string | null
          id?: string
          industry?: string | null
          is_active?: boolean | null
          last_email_date?: string | null
          monitoring_email?: string
          most_common_send_day?: string | null
          most_common_send_time?: string | null
          name?: string
          notes?: string | null
          total_emails?: number | null
          updated_at?: string | null
          user_id?: string
          voice_confidence_score?: number | null
          voice_last_updated?: string | null
          voice_prompt?: string | null
          website?: string | null
        }
        Relationships: []
      }
      content_calendar_projects: {
        Row: {
          auto_schedule_enabled: boolean
          brand_voice: string
          brand_voice_id: string | null
          business_name: string
          created_at: string
          id: string
          industry: string
          knowledge_base: string | null
          late_profile_id: string | null
          main_offering: string
          platform: string
          primary_goal: string
          project_name: string
          target_audience: string
          unique_value: string
          updated_at: string
          use_queue: boolean
          user_id: string
        }
        Insert: {
          auto_schedule_enabled?: boolean
          brand_voice?: string
          brand_voice_id?: string | null
          business_name: string
          created_at?: string
          id?: string
          industry?: string
          knowledge_base?: string | null
          late_profile_id?: string | null
          main_offering?: string
          platform?: string
          primary_goal?: string
          project_name: string
          target_audience?: string
          unique_value?: string
          updated_at?: string
          use_queue?: boolean
          user_id: string
        }
        Update: {
          auto_schedule_enabled?: boolean
          brand_voice?: string
          brand_voice_id?: string | null
          business_name?: string
          created_at?: string
          id?: string
          industry?: string
          knowledge_base?: string | null
          late_profile_id?: string | null
          main_offering?: string
          platform?: string
          primary_goal?: string
          project_name?: string
          target_audience?: string
          unique_value?: string
          updated_at?: string
          use_queue?: boolean
          user_id?: string
        }
        Relationships: []
      }
      content_calendars: {
        Row: {
          business_name: string
          calendar_data: Json
          created_at: string
          id: string
          project_id: string
          project_name: string
          updated_at: string
          user_id: string
          week_range: string
        }
        Insert: {
          business_name: string
          calendar_data: Json
          created_at?: string
          id?: string
          project_id: string
          project_name: string
          updated_at?: string
          user_id: string
          week_range: string
        }
        Update: {
          business_name?: string
          calendar_data?: Json
          created_at?: string
          id?: string
          project_id?: string
          project_name?: string
          updated_at?: string
          user_id?: string
          week_range?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          kb_id: string | null
          model: string | null
          rolling_summary: string | null
          summary_up_to_message_id: string | null
          summary_updated_at: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          kb_id?: string | null
          model?: string | null
          rolling_summary?: string | null
          summary_up_to_message_id?: string | null
          summary_updated_at?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          kb_id?: string | null
          model?: string | null
          rolling_summary?: string | null
          summary_up_to_message_id?: string | null
          summary_updated_at?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      custom_categories: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      direct_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "dm_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string | null
          participant_1: string
          participant_2: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          participant_1: string
          participant_2: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          participant_1?: string
          participant_2?: string
        }
        Relationships: []
      }
      ebook_projects: {
        Row: {
          allow_download: boolean
          author_name: string
          book_cover_url: string | null
          chapters: Json | null
          created_at: string | null
          cta_enabled: boolean | null
          cta_text: string | null
          cta_url: string | null
          current_chapter: number | null
          current_step: string | null
          id: string
          is_public: boolean | null
          share_slug: string | null
          status: string
          table_of_contents: Json | null
          target_audience: string
          title: string
          tone: string
          topic: string
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          allow_download?: boolean
          author_name: string
          book_cover_url?: string | null
          chapters?: Json | null
          created_at?: string | null
          cta_enabled?: boolean | null
          cta_text?: string | null
          cta_url?: string | null
          current_chapter?: number | null
          current_step?: string | null
          id?: string
          is_public?: boolean | null
          share_slug?: string | null
          status?: string
          table_of_contents?: Json | null
          target_audience: string
          title: string
          tone?: string
          topic: string
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          allow_download?: boolean
          author_name?: string
          book_cover_url?: string | null
          chapters?: Json | null
          created_at?: string | null
          cta_enabled?: boolean | null
          cta_text?: string | null
          cta_url?: string | null
          current_chapter?: number | null
          current_step?: string | null
          id?: string
          is_public?: boolean | null
          share_slug?: string | null
          status?: string
          table_of_contents?: Json | null
          target_audience?: string
          title?: string
          tone?: string
          topic?: string
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ebook_projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      email_comparisons: {
        Row: {
          compared_at: string | null
          compared_competitor_ids: Json
          competitor_benchmark: Json
          competitor_example_ids: Json | null
          gaps_identified: Json
          id: string
          my_email_id: string
          scores: Json
          specific_recommendations: Json
          strengths_identified: Json
        }
        Insert: {
          compared_at?: string | null
          compared_competitor_ids: Json
          competitor_benchmark: Json
          competitor_example_ids?: Json | null
          gaps_identified: Json
          id?: string
          my_email_id: string
          scores: Json
          specific_recommendations: Json
          strengths_identified: Json
        }
        Update: {
          compared_at?: string | null
          compared_competitor_ids?: Json
          competitor_benchmark?: Json
          competitor_example_ids?: Json | null
          gaps_identified?: Json
          id?: string
          my_email_id?: string
          scores?: Json
          specific_recommendations?: Json
          strengths_identified?: Json
        }
        Relationships: [
          {
            foreignKeyName: "email_comparisons_my_email_id_fkey"
            columns: ["my_email_id"]
            isOneToOne: true
            referencedRelation: "my_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      email_projects: {
        Row: {
          brand_voice_id: string | null
          business_name: string
          call_to_action: string
          company_name: string | null
          created_at: string | null
          email_length: string
          email_type: string
          emotional_intensity: number | null
          formality_level: number | null
          framework: string
          generate_variants: boolean | null
          generated_emails: Json | null
          id: string
          include_ps: boolean | null
          include_testimonial: boolean | null
          kb_id: string | null
          main_benefit: string
          pain_points: string
          personal_trigger: string | null
          primary_goal: string
          product_service: string
          project_name: string
          proof_elements: string | null
          recent_activity: string | null
          recipient_name: string | null
          secondary_goal: string | null
          subject_line_style: string
          subject_line_variants: number | null
          target_audience: string
          tone: string
          triggers: string[] | null
          unique_value: string
          updated_at: string | null
          urgency_element: string | null
          user_id: string
          variant_count: number | null
        }
        Insert: {
          brand_voice_id?: string | null
          business_name: string
          call_to_action: string
          company_name?: string | null
          created_at?: string | null
          email_length?: string
          email_type: string
          emotional_intensity?: number | null
          formality_level?: number | null
          framework?: string
          generate_variants?: boolean | null
          generated_emails?: Json | null
          id?: string
          include_ps?: boolean | null
          include_testimonial?: boolean | null
          kb_id?: string | null
          main_benefit: string
          pain_points: string
          personal_trigger?: string | null
          primary_goal: string
          product_service: string
          project_name: string
          proof_elements?: string | null
          recent_activity?: string | null
          recipient_name?: string | null
          secondary_goal?: string | null
          subject_line_style?: string
          subject_line_variants?: number | null
          target_audience: string
          tone?: string
          triggers?: string[] | null
          unique_value: string
          updated_at?: string | null
          urgency_element?: string | null
          user_id: string
          variant_count?: number | null
        }
        Update: {
          brand_voice_id?: string | null
          business_name?: string
          call_to_action?: string
          company_name?: string | null
          created_at?: string | null
          email_length?: string
          email_type?: string
          emotional_intensity?: number | null
          formality_level?: number | null
          framework?: string
          generate_variants?: boolean | null
          generated_emails?: Json | null
          id?: string
          include_ps?: boolean | null
          include_testimonial?: boolean | null
          kb_id?: string | null
          main_benefit?: string
          pain_points?: string
          personal_trigger?: string | null
          primary_goal?: string
          product_service?: string
          project_name?: string
          proof_elements?: string | null
          recent_activity?: string | null
          recipient_name?: string | null
          secondary_goal?: string | null
          subject_line_style?: string
          subject_line_variants?: number | null
          target_audience?: string
          tone?: string
          triggers?: string[] | null
          unique_value?: string
          updated_at?: string | null
          urgency_element?: string | null
          user_id?: string
          variant_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "email_projects_brand_voice_id_fkey"
            columns: ["brand_voice_id"]
            isOneToOne: false
            referencedRelation: "brand_voices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_projects_kb_id_fkey"
            columns: ["kb_id"]
            isOneToOne: false
            referencedRelation: "knowledge_bases"
            referencedColumns: ["id"]
          },
        ]
      }
      email_sequences: {
        Row: {
          created_at: string
          description: string | null
          goal: string | null
          id: string
          is_active: boolean
          name: string
          sequence_type: string
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          goal?: string | null
          id?: string
          is_active?: boolean
          name: string
          sequence_type: string
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          goal?: string | null
          id?: string
          is_active?: boolean
          name?: string
          sequence_type?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_sequences_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      form_submissions: {
        Row: {
          added_to_sequence: boolean | null
          additional_data: Json | null
          company: string | null
          created_at: string | null
          email: string
          first_name: string | null
          id: string
          ip_address: string | null
          landing_page_id: string
          last_name: string | null
          lead_magnet_id: string | null
          lead_magnet_sent: boolean | null
          lead_magnet_sent_at: string | null
          opted_in_marketing: boolean | null
          phone: string | null
          referrer: string | null
          sequence_id: string | null
          user_agent: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          added_to_sequence?: boolean | null
          additional_data?: Json | null
          company?: string | null
          created_at?: string | null
          email: string
          first_name?: string | null
          id?: string
          ip_address?: string | null
          landing_page_id: string
          last_name?: string | null
          lead_magnet_id?: string | null
          lead_magnet_sent?: boolean | null
          lead_magnet_sent_at?: string | null
          opted_in_marketing?: boolean | null
          phone?: string | null
          referrer?: string | null
          sequence_id?: string | null
          user_agent?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          added_to_sequence?: boolean | null
          additional_data?: Json | null
          company?: string | null
          created_at?: string | null
          email?: string
          first_name?: string | null
          id?: string
          ip_address?: string | null
          landing_page_id?: string
          last_name?: string | null
          lead_magnet_id?: string | null
          lead_magnet_sent?: boolean | null
          lead_magnet_sent_at?: string | null
          opted_in_marketing?: boolean | null
          phone?: string | null
          referrer?: string | null
          sequence_id?: string | null
          user_agent?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_submissions_landing_page_id_fkey"
            columns: ["landing_page_id"]
            isOneToOne: false
            referencedRelation: "landing_page_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_submissions_lead_magnet_id_fkey"
            columns: ["lead_magnet_id"]
            isOneToOne: false
            referencedRelation: "lead_magnet_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_submissions_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_categories: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          icon: string
          id: string
          is_active: boolean
          name: string
          slug: string
          thread_count: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          thread_count?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          thread_count?: number
        }
        Relationships: []
      }
      forum_replies: {
        Row: {
          content: string
          created_at: string
          downvote_count: number
          id: string
          is_accepted_answer: boolean
          parent_reply_id: string | null
          thread_id: string
          updated_at: string
          upvote_count: number
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          downvote_count?: number
          id?: string
          is_accepted_answer?: boolean
          parent_reply_id?: string | null
          thread_id: string
          updated_at?: string
          upvote_count?: number
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          downvote_count?: number
          id?: string
          is_accepted_answer?: boolean
          parent_reply_id?: string | null
          thread_id?: string
          updated_at?: string
          upvote_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_replies_parent_reply_id_fkey"
            columns: ["parent_reply_id"]
            isOneToOne: false
            referencedRelation: "forum_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_replies_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "forum_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_threads: {
        Row: {
          category_id: string
          content: string
          created_at: string
          id: string
          is_locked: boolean
          is_pinned: boolean
          is_solved: boolean
          last_reply_at: string | null
          last_reply_by: string | null
          reply_count: number
          title: string
          updated_at: string
          upvote_count: number
          user_id: string
          view_count: number
        }
        Insert: {
          category_id: string
          content: string
          created_at?: string
          id?: string
          is_locked?: boolean
          is_pinned?: boolean
          is_solved?: boolean
          last_reply_at?: string | null
          last_reply_by?: string | null
          reply_count?: number
          title: string
          updated_at?: string
          upvote_count?: number
          user_id: string
          view_count?: number
        }
        Update: {
          category_id?: string
          content?: string
          created_at?: string
          id?: string
          is_locked?: boolean
          is_pinned?: boolean
          is_solved?: boolean
          last_reply_at?: string | null
          last_reply_by?: string | null
          reply_count?: number
          title?: string
          updated_at?: string
          upvote_count?: number
          user_id?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "forum_threads_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "forum_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_votes: {
        Row: {
          created_at: string
          id: string
          reply_id: string | null
          thread_id: string | null
          user_id: string
          vote_type: string
        }
        Insert: {
          created_at?: string
          id?: string
          reply_id?: string | null
          thread_id?: string | null
          user_id: string
          vote_type: string
        }
        Update: {
          created_at?: string
          id?: string
          reply_id?: string | null
          thread_id?: string | null
          user_id?: string
          vote_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_votes_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "forum_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_votes_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "forum_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      frameworks: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          example_email_ids: Json | null
          framework_name: string
          id: string
          times_used: number | null
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          example_email_ids?: Json | null
          framework_name: string
          id?: string
          times_used?: number | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          example_email_ids?: Json | null
          framework_name?: string
          id?: string
          times_used?: number | null
        }
        Relationships: []
      }
      fsaos_assertion_jti: {
        Row: {
          jti: string
          op_id: string | null
          seen_at: string
        }
        Insert: {
          jti: string
          op_id?: string | null
          seen_at?: string
        }
        Update: {
          jti?: string
          op_id?: string | null
          seen_at?: string
        }
        Relationships: []
      }
      fsaos_backfill_run: {
        Row: {
          attribution_summary: Json
          duration_ms: number | null
          finished_at: string | null
          id: number
          layer_counts: Json
          notes: string | null
          started_at: string
          status: string
          total_rows: number
          user_id: string
        }
        Insert: {
          attribution_summary?: Json
          duration_ms?: number | null
          finished_at?: string | null
          id?: number
          layer_counts?: Json
          notes?: string | null
          started_at?: string
          status?: string
          total_rows?: number
          user_id: string
        }
        Update: {
          attribution_summary?: Json
          duration_ms?: number | null
          finished_at?: string | null
          id?: number
          layer_counts?: Json
          notes?: string | null
          started_at?: string
          status?: string
          total_rows?: number
          user_id?: string
        }
        Relationships: []
      }
      fsaos_dedupe_backup_20260805: {
        Row: {
          backed_up_at: string
          backup_id: string
          row_data: Json
          row_id: string
          source_table: string
          url: string | null
          user_id: string
        }
        Insert: {
          backed_up_at?: string
          backup_id?: string
          row_data: Json
          row_id: string
          source_table: string
          url?: string | null
          user_id: string
        }
        Update: {
          backed_up_at?: string
          backup_id?: string
          row_data?: Json
          row_id?: string
          source_table?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      fsaos_ingest_config: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      fsaos_ingest_dlq: {
        Row: {
          attempts: number
          failed_at: string
          id: number
          last_status: number | null
          payload: Json
        }
        Insert: {
          attempts: number
          failed_at?: string
          id?: number
          last_status?: number | null
          payload: Json
        }
        Update: {
          attempts?: number
          failed_at?: string
          id?: number
          last_status?: number | null
          payload?: Json
        }
        Relationships: []
      }
      fsaos_url_map: {
        Row: {
          created_at: string
          id_column: string
          is_active: boolean
          table_name: string
          updated_at: string
          url_template: string
        }
        Insert: {
          created_at?: string
          id_column?: string
          is_active?: boolean
          table_name: string
          updated_at?: string
          url_template: string
        }
        Update: {
          created_at?: string
          id_column?: string
          is_active?: boolean
          table_name?: string
          updated_at?: string
          url_template?: string
        }
        Relationships: []
      }
      funnel_blueprint_projects: {
        Row: {
          blueprint_data: Json | null
          business_name: string | null
          created_at: string | null
          executive_summary: string | null
          id: string
          industry: string | null
          name: string
          selected_competitor_ids: string[] | null
          status: string | null
          target_market: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          blueprint_data?: Json | null
          business_name?: string | null
          created_at?: string | null
          executive_summary?: string | null
          id?: string
          industry?: string | null
          name: string
          selected_competitor_ids?: string[] | null
          status?: string | null
          target_market?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          blueprint_data?: Json | null
          business_name?: string | null
          created_at?: string | null
          executive_summary?: string | null
          id?: string
          industry?: string | null
          name?: string
          selected_competitor_ids?: string[] | null
          status?: string | null
          target_market?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      funnel_blueprint_sections: {
        Row: {
          content: Json
          created_at: string | null
          id: string
          insights: string[] | null
          project_id: string
          recommendations: string[] | null
          section_order: number
          section_type: string
          title: string
          updated_at: string | null
        }
        Insert: {
          content: Json
          created_at?: string | null
          id?: string
          insights?: string[] | null
          project_id: string
          recommendations?: string[] | null
          section_order: number
          section_type: string
          title: string
          updated_at?: string | null
        }
        Update: {
          content?: Json
          created_at?: string | null
          id?: string
          insights?: string[] | null
          project_id?: string
          recommendations?: string[] | null
          section_order?: number
          section_type?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "funnel_blueprint_sections_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "funnel_blueprint_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      gamma_generations: {
        Row: {
          completed_at: string | null
          created_at: string
          download_url: string | null
          error_message: string | null
          export_format: string | null
          final_status: string | null
          format: string
          gamma_response_id: string | null
          id: string
          image_source: string | null
          input_text_length: number
          num_cards: number
          response_data: Json | null
          storage_path: string | null
          success: boolean
          text_mode: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          download_url?: string | null
          error_message?: string | null
          export_format?: string | null
          final_status?: string | null
          format: string
          gamma_response_id?: string | null
          id?: string
          image_source?: string | null
          input_text_length: number
          num_cards: number
          response_data?: Json | null
          storage_path?: string | null
          success?: boolean
          text_mode: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          download_url?: string | null
          error_message?: string | null
          export_format?: string | null
          final_status?: string | null
          format?: string
          gamma_response_id?: string | null
          id?: string
          image_source?: string | null
          input_text_length?: number
          num_cards?: number
          response_data?: Json | null
          storage_path?: string | null
          success?: boolean
          text_mode?: string
          user_id?: string
        }
        Relationships: []
      }
      ghl_sync_logs: {
        Row: {
          calendar_id: string | null
          days_synced: number
          error_message: string | null
          id: string
          status: string
          synced_at: string | null
          user_id: string
        }
        Insert: {
          calendar_id?: string | null
          days_synced: number
          error_message?: string | null
          id?: string
          status: string
          synced_at?: string | null
          user_id: string
        }
        Update: {
          calendar_id?: string | null
          days_synced?: number
          error_message?: string | null
          id?: string
          status?: string
          synced_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ghl_sync_logs_calendar_id_fkey"
            columns: ["calendar_id"]
            isOneToOne: false
            referencedRelation: "content_calendars"
            referencedColumns: ["id"]
          },
        ]
      }
      hire_postings: {
        Row: {
          budget_range: string
          created_at: string
          experience_level: string
          generated_content: Json
          hiring_goal: string
          hours_per_week: string
          id: string
          initial_description: string
          updated_at: string
          user_id: string
        }
        Insert: {
          budget_range: string
          created_at?: string
          experience_level: string
          generated_content: Json
          hiring_goal: string
          hours_per_week: string
          id?: string
          initial_description: string
          updated_at?: string
          user_id: string
        }
        Update: {
          budget_range?: string
          created_at?: string
          experience_level?: string
          generated_content?: Json
          hiring_goal?: string
          hours_per_week?: string
          id?: string
          initial_description?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      image_packs: {
        Row: {
          cover_image_url: string | null
          created_at: string | null
          description: string | null
          download_count: number | null
          etsy_listing_url: string | null
          id: string
          is_published: boolean | null
          price: number | null
          title: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          cover_image_url?: string | null
          created_at?: string | null
          description?: string | null
          download_count?: number | null
          etsy_listing_url?: string | null
          id?: string
          is_published?: boolean | null
          price?: number | null
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string | null
          description?: string | null
          download_count?: number | null
          etsy_listing_url?: string | null
          id?: string
          is_published?: boolean | null
          price?: number | null
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      image_tags: {
        Row: {
          created_at: string | null
          id: string
          image_id: string
          tag: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          image_id: string
          tag: string
        }
        Update: {
          created_at?: string | null
          id?: string
          image_id?: string
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "image_tags_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "user_images"
            referencedColumns: ["id"]
          },
        ]
      }
      improvement_tracking: {
        Row: {
          created_at: string | null
          id: string
          measurement_date: string | null
          metric_name: string
          notes: string | null
          score: number
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          measurement_date?: string | null
          metric_name: string
          notes?: string | null
          score: number
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          measurement_date?: string | null
          metric_name?: string
          notes?: string | null
          score?: number
          user_id?: string
        }
        Relationships: []
      }
      invite_code_usage: {
        Row: {
          id: string
          invite_code_id: string
          used_at: string
          user_id: string
        }
        Insert: {
          id?: string
          invite_code_id: string
          used_at?: string
          user_id: string
        }
        Update: {
          id?: string
          invite_code_id?: string
          used_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invite_code_usage_invite_code_id_fkey"
            columns: ["invite_code_id"]
            isOneToOne: false
            referencedRelation: "invite_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      invite_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          max_uses: number
          membership_tier: string
          notes: string | null
          use_count: number
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number
          membership_tier?: string
          notes?: string | null
          use_count?: number
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number
          membership_tier?: string
          notes?: string | null
          use_count?: number
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: []
      }
      invite_requests: {
        Row: {
          created_at: string
          id: string
          message: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invite_requests_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invite_requests_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles_with_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invite_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invite_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_base_chunks: {
        Row: {
          chunk_index: number
          content: string
          created_at: string
          document_id: string
          embedding: string | null
          id: string
          kb_id: string
          metadata: Json | null
        }
        Insert: {
          chunk_index: number
          content: string
          created_at?: string
          document_id: string
          embedding?: string | null
          id?: string
          kb_id: string
          metadata?: Json | null
        }
        Update: {
          chunk_index?: number
          content?: string
          created_at?: string
          document_id?: string
          embedding?: string | null
          id?: string
          kb_id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_base_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "knowledge_base_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_base_chunks_kb_id_fkey"
            columns: ["kb_id"]
            isOneToOne: false
            referencedRelation: "knowledge_bases"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_base_documents: {
        Row: {
          chunk_count: number | null
          content: string | null
          created_at: string
          error_message: string | null
          file_name: string | null
          file_path: string | null
          file_size: number | null
          file_type: string | null
          file_url: string | null
          id: string
          kb_id: string
          metadata: Json | null
          mime_type: string | null
          status: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          chunk_count?: number | null
          content?: string | null
          created_at?: string
          error_message?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          kb_id: string
          metadata?: Json | null
          mime_type?: string | null
          status?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          chunk_count?: number | null
          content?: string | null
          created_at?: string
          error_message?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          kb_id?: string
          metadata?: Json | null
          mime_type?: string | null
          status?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_base_documents_kb_id_fkey"
            columns: ["kb_id"]
            isOneToOne: false
            referencedRelation: "knowledge_bases"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_bases: {
        Row: {
          brand_voice_id: string | null
          color: string | null
          created_at: string
          description: string | null
          id: string
          is_shared: boolean | null
          name: string
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          brand_voice_id?: string | null
          color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_shared?: boolean | null
          name: string
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          brand_voice_id?: string | null
          color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_shared?: boolean | null
          name?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_bases_brand_voice_id_fkey"
            columns: ["brand_voice_id"]
            isOneToOne: false
            referencedRelation: "brand_voices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_bases_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_page_analysis: {
        Row: {
          analyzed_at: string | null
          created_at: string | null
          cta_buttons: Json | null
          cta_url: string
          email_id: string
          headline: string | null
          html_content: string | null
          id: string
          images_found: Json | null
          messaging_consistency_score: number | null
          offer_details: Json | null
          page_structure: Json | null
          page_title: string | null
          scraped_content: string | null
          subheadline: string | null
        }
        Insert: {
          analyzed_at?: string | null
          created_at?: string | null
          cta_buttons?: Json | null
          cta_url: string
          email_id: string
          headline?: string | null
          html_content?: string | null
          id?: string
          images_found?: Json | null
          messaging_consistency_score?: number | null
          offer_details?: Json | null
          page_structure?: Json | null
          page_title?: string | null
          scraped_content?: string | null
          subheadline?: string | null
        }
        Update: {
          analyzed_at?: string | null
          created_at?: string | null
          cta_buttons?: Json | null
          cta_url?: string
          email_id?: string
          headline?: string | null
          html_content?: string | null
          id?: string
          images_found?: Json | null
          messaging_consistency_score?: number | null
          offer_details?: Json | null
          page_structure?: Json | null
          page_title?: string | null
          scraped_content?: string | null
          subheadline?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "landing_page_analysis_email_id_fkey"
            columns: ["email_id"]
            isOneToOne: false
            referencedRelation: "competitor_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_page_domains: {
        Row: {
          created_at: string | null
          dns_records: Json | null
          domain: string
          id: string
          is_verified: boolean | null
          landing_page_id: string | null
          ssl_provisioned: boolean | null
          updated_at: string | null
          user_id: string | null
          verification_token: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string | null
          dns_records?: Json | null
          domain: string
          id?: string
          is_verified?: boolean | null
          landing_page_id?: string | null
          ssl_provisioned?: boolean | null
          updated_at?: string | null
          user_id?: string | null
          verification_token: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          dns_records?: Json | null
          domain?: string
          id?: string
          is_verified?: boolean | null
          landing_page_id?: string | null
          ssl_provisioned?: boolean | null
          updated_at?: string | null
          user_id?: string | null
          verification_token?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "landing_page_domains_landing_page_id_fkey"
            columns: ["landing_page_id"]
            isOneToOne: false
            referencedRelation: "landing_page_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_page_projects: {
        Row: {
          brand_colors: Json
          business_name: string
          created_at: string
          cta_button_style: string
          custom_domain: string | null
          domain_verification_token: string | null
          domain_verified: boolean | null
          email_sequence_id: string | null
          font_style: string
          form_config: Json | null
          form_fields: Json | null
          form_submit_text: string | null
          generated_copy: Json | null
          html_export: string | null
          id: string
          industry: string
          is_published: boolean | null
          landing_page_goal: string
          last_viewed_at: string | null
          layout_density: string
          lead_magnet_id: string | null
          logo_url: string | null
          main_offer: string
          page_views: number | null
          preview_url: string | null
          public_url: string | null
          published_at: string | null
          published_html: string | null
          slug: string | null
          ssl_status: string | null
          status: string | null
          storage_path: string | null
          target_audience: string
          template_id: string
          thank_you_message: string | null
          updated_at: string
          user_id: string
          website_url: string | null
        }
        Insert: {
          brand_colors?: Json
          business_name: string
          created_at?: string
          cta_button_style?: string
          custom_domain?: string | null
          domain_verification_token?: string | null
          domain_verified?: boolean | null
          email_sequence_id?: string | null
          font_style?: string
          form_config?: Json | null
          form_fields?: Json | null
          form_submit_text?: string | null
          generated_copy?: Json | null
          html_export?: string | null
          id?: string
          industry: string
          is_published?: boolean | null
          landing_page_goal: string
          last_viewed_at?: string | null
          layout_density?: string
          lead_magnet_id?: string | null
          logo_url?: string | null
          main_offer: string
          page_views?: number | null
          preview_url?: string | null
          public_url?: string | null
          published_at?: string | null
          published_html?: string | null
          slug?: string | null
          ssl_status?: string | null
          status?: string | null
          storage_path?: string | null
          target_audience: string
          template_id: string
          thank_you_message?: string | null
          updated_at?: string
          user_id: string
          website_url?: string | null
        }
        Update: {
          brand_colors?: Json
          business_name?: string
          created_at?: string
          cta_button_style?: string
          custom_domain?: string | null
          domain_verification_token?: string | null
          domain_verified?: boolean | null
          email_sequence_id?: string | null
          font_style?: string
          form_config?: Json | null
          form_fields?: Json | null
          form_submit_text?: string | null
          generated_copy?: Json | null
          html_export?: string | null
          id?: string
          industry?: string
          is_published?: boolean | null
          landing_page_goal?: string
          last_viewed_at?: string | null
          layout_density?: string
          lead_magnet_id?: string | null
          logo_url?: string | null
          main_offer?: string
          page_views?: number | null
          preview_url?: string | null
          public_url?: string | null
          published_at?: string | null
          published_html?: string | null
          slug?: string | null
          ssl_status?: string | null
          status?: string | null
          storage_path?: string | null
          target_audience?: string
          template_id?: string
          thank_you_message?: string | null
          updated_at?: string
          user_id?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "landing_page_projects_email_sequence_id_fkey"
            columns: ["email_sequence_id"]
            isOneToOne: false
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "landing_page_projects_lead_magnet_id_fkey"
            columns: ["lead_magnet_id"]
            isOneToOne: false
            referencedRelation: "lead_magnet_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_magnet_projects: {
        Row: {
          business_name: string | null
          cover_image_url: string | null
          created_at: string | null
          customer_journey: string | null
          email_sequence_id: string | null
          id: string
          ideal_customer: string | null
          industry: string | null
          industry_template_id: string | null
          landing_page_id: string | null
          language_code: string | null
          main_problem: string | null
          pdf_url: string | null
          preferred_type: string | null
          status: string | null
          structured_content: Json
          title: string
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          business_name?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          customer_journey?: string | null
          email_sequence_id?: string | null
          id?: string
          ideal_customer?: string | null
          industry?: string | null
          industry_template_id?: string | null
          landing_page_id?: string | null
          language_code?: string | null
          main_problem?: string | null
          pdf_url?: string | null
          preferred_type?: string | null
          status?: string | null
          structured_content: Json
          title: string
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          business_name?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          customer_journey?: string | null
          email_sequence_id?: string | null
          id?: string
          ideal_customer?: string | null
          industry?: string | null
          industry_template_id?: string | null
          landing_page_id?: string | null
          language_code?: string | null
          main_problem?: string | null
          pdf_url?: string | null
          preferred_type?: string | null
          status?: string | null
          structured_content?: Json
          title?: string
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_magnet_projects_email_sequence_id_fkey"
            columns: ["email_sequence_id"]
            isOneToOne: false
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_magnet_projects_landing_page_id_fkey"
            columns: ["landing_page_id"]
            isOneToOne: false
            referencedRelation: "landing_page_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_magnet_projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_text: string | null
          attachments: Json | null
          content: string
          conversation_id: string
          created_at: string
          embedding: string | null
          embedding_model: string | null
          id: string
          images: Json | null
          role: string
        }
        Insert: {
          attachment_text?: string | null
          attachments?: Json | null
          content: string
          conversation_id: string
          created_at?: string
          embedding?: string | null
          embedding_model?: string | null
          id?: string
          images?: Json | null
          role: string
        }
        Update: {
          attachment_text?: string | null
          attachments?: Json | null
          content?: string
          conversation_id?: string
          created_at?: string
          embedding?: string | null
          embedding_model?: string | null
          id?: string
          images?: Json | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      morph_styles: {
        Row: {
          created_at: string | null
          created_by: string
          display_order: number
          id: string
          is_active: boolean
          name: string
          prompt: string
          thumbnail_url: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          prompt: string
          thumbnail_url: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          prompt?: string
          thumbnail_url?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      music_tracks: {
        Row: {
          audio_url: string
          created_at: string
          duration: number | null
          id: string
          image_url: string | null
          original_track_id: string | null
          prompt: string | null
          tags: string | null
          task_id: string | null
          title: string
          user_id: string
        }
        Insert: {
          audio_url: string
          created_at?: string
          duration?: number | null
          id?: string
          image_url?: string | null
          original_track_id?: string | null
          prompt?: string | null
          tags?: string | null
          task_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          audio_url?: string
          created_at?: string
          duration?: number | null
          id?: string
          image_url?: string | null
          original_track_id?: string | null
          prompt?: string | null
          tags?: string | null
          task_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      my_email_analysis: {
        Row: {
          analyzed_at: string | null
          copy_framework: string | null
          cta_count: number | null
          cta_primary: string | null
          emotional_triggers: Json | null
          hook_type: string | null
          id: string
          images_urls: Json | null
          key_insights: Json | null
          links_extracted: Json | null
          my_email_id: string
          offer_details: Json | null
          offer_detected: boolean | null
          overall_score: number | null
          proof_elements: Json | null
          voice_characteristics: Json | null
        }
        Insert: {
          analyzed_at?: string | null
          copy_framework?: string | null
          cta_count?: number | null
          cta_primary?: string | null
          emotional_triggers?: Json | null
          hook_type?: string | null
          id?: string
          images_urls?: Json | null
          key_insights?: Json | null
          links_extracted?: Json | null
          my_email_id: string
          offer_details?: Json | null
          offer_detected?: boolean | null
          overall_score?: number | null
          proof_elements?: Json | null
          voice_characteristics?: Json | null
        }
        Update: {
          analyzed_at?: string | null
          copy_framework?: string | null
          cta_count?: number | null
          cta_primary?: string | null
          emotional_triggers?: Json | null
          hook_type?: string | null
          id?: string
          images_urls?: Json | null
          key_insights?: Json | null
          links_extracted?: Json | null
          my_email_id?: string
          offer_details?: Json | null
          offer_detected?: boolean | null
          overall_score?: number | null
          proof_elements?: Json | null
          voice_characteristics?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "my_email_analysis_my_email_id_fkey"
            columns: ["my_email_id"]
            isOneToOne: true
            referencedRelation: "my_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      my_emails: {
        Row: {
          created_at: string | null
          email_platform: string | null
          external_email_id: string | null
          html_body: string | null
          id: string
          is_analyzed: boolean | null
          plain_text_body: string | null
          preview_text: string | null
          raw_file_url: string | null
          reading_level: number | null
          send_datetime: string
          subject_line: string
          user_id: string
          word_count: number | null
        }
        Insert: {
          created_at?: string | null
          email_platform?: string | null
          external_email_id?: string | null
          html_body?: string | null
          id?: string
          is_analyzed?: boolean | null
          plain_text_body?: string | null
          preview_text?: string | null
          raw_file_url?: string | null
          reading_level?: number | null
          send_datetime: string
          subject_line: string
          user_id: string
          word_count?: number | null
        }
        Update: {
          created_at?: string | null
          email_platform?: string | null
          external_email_id?: string | null
          html_body?: string | null
          id?: string
          is_analyzed?: boolean | null
          plain_text_body?: string | null
          preview_text?: string | null
          raw_file_url?: string | null
          reading_level?: number | null
          send_datetime?: string
          subject_line?: string
          user_id?: string
          word_count?: number | null
        }
        Relationships: []
      }
      newsletter_projects: {
        Row: {
          brand_context: string | null
          created_at: string
          default_articles: number
          default_date_range: string
          id: string
          industry: string
          kb_id: string | null
          newsletter_name: string
          project_name: string
          target_audience: string
          tone: string
          updated_at: string
          user_id: string
        }
        Insert: {
          brand_context?: string | null
          created_at?: string
          default_articles?: number
          default_date_range?: string
          id?: string
          industry: string
          kb_id?: string | null
          newsletter_name: string
          project_name: string
          target_audience: string
          tone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          brand_context?: string | null
          created_at?: string
          default_articles?: number
          default_date_range?: string
          id?: string
          industry?: string
          kb_id?: string | null
          newsletter_name?: string
          project_name?: string
          target_audience?: string
          tone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_projects_kb_id_fkey"
            columns: ["kb_id"]
            isOneToOne: false
            referencedRelation: "knowledge_bases"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string | null
          id: string
          is_read: boolean | null
          message: string
          related_id: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          related_id?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          related_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      offer_emails: {
        Row: {
          created_at: string | null
          email_id: string
          id: string
          offer_id: string
        }
        Insert: {
          created_at?: string | null
          email_id: string
          id?: string
          offer_id: string
        }
        Update: {
          created_at?: string | null
          email_id?: string
          id?: string
          offer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_emails_email_id_fkey"
            columns: ["email_id"]
            isOneToOne: false
            referencedRelation: "competitor_emails"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_emails_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      offers: {
        Row: {
          bonuses: Json | null
          competitor_id: string
          created_at: string | null
          first_seen_date: string
          guarantee: string | null
          id: string
          is_active: boolean | null
          last_seen_date: string
          offer_name: string | null
          offer_type: string | null
          payment_options: Json | null
          price: number | null
          times_promoted: number | null
          urgency_deadline: string | null
          urgency_type: string | null
        }
        Insert: {
          bonuses?: Json | null
          competitor_id: string
          created_at?: string | null
          first_seen_date: string
          guarantee?: string | null
          id?: string
          is_active?: boolean | null
          last_seen_date: string
          offer_name?: string | null
          offer_type?: string | null
          payment_options?: Json | null
          price?: number | null
          times_promoted?: number | null
          urgency_deadline?: string | null
          urgency_type?: string | null
        }
        Update: {
          bonuses?: Json | null
          competitor_id?: string
          created_at?: string | null
          first_seen_date?: string
          guarantee?: string | null
          id?: string
          is_active?: boolean | null
          last_seen_date?: string
          offer_name?: string | null
          offer_type?: string | null
          payment_options?: Json | null
          price?: number | null
          times_promoted?: number | null
          urgency_deadline?: string | null
          urgency_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "offers_competitor_id_fkey"
            columns: ["competitor_id"]
            isOneToOne: false
            referencedRelation: "competitors"
            referencedColumns: ["id"]
          },
        ]
      }
      old_users: {
        Row: {
          created_at: string | null
          email: string
          id: string
          is_migrated: boolean
        }
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          is_migrated?: boolean
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          is_migrated?: boolean
        }
        Relationships: []
      }
      pack_items: {
        Row: {
          created_at: string | null
          id: string
          image_id: string
          pack_id: string
          sort_order: number | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          image_id: string
          pack_id: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          image_id?: string
          pack_id?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pack_items_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "user_images"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pack_items_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "image_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_tokens: {
        Row: {
          created_at: string
          email: string
          expires_at: string | null
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          expires_at?: string | null
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string | null
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      pending_music_jobs: {
        Row: {
          audio_url: string | null
          created_at: string
          custom_mode: boolean | null
          error_message: string | null
          expires_at: string
          id: string
          instrumental: boolean | null
          prompt: string | null
          provider_status: string | null
          status: string
          style: string | null
          task_id: string | null
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          audio_url?: string | null
          created_at?: string
          custom_mode?: boolean | null
          error_message?: string | null
          expires_at?: string
          id?: string
          instrumental?: boolean | null
          prompt?: string | null
          provider_status?: string | null
          status?: string
          style?: string | null
          task_id?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          audio_url?: string | null
          created_at?: string
          custom_mode?: boolean | null
          error_message?: string | null
          expires_at?: string
          id?: string
          instrumental?: boolean | null
          prompt?: string | null
          provider_status?: string | null
          status?: string
          style?: string | null
          task_id?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pending_video_jobs: {
        Row: {
          created_at: string
          error_message: string | null
          expires_at: string
          id: string
          mode: string
          model: string
          prompt: string | null
          request_id: string | null
          response_url: string | null
          status: string
          status_url: string | null
          task_id: string | null
          updated_at: string
          user_id: string
          video_url: string | null
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          expires_at: string
          id?: string
          mode: string
          model: string
          prompt?: string | null
          request_id?: string | null
          response_url?: string | null
          status?: string
          status_url?: string | null
          task_id?: string | null
          updated_at?: string
          user_id: string
          video_url?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          expires_at?: string
          id?: string
          mode?: string
          model?: string
          prompt?: string | null
          request_id?: string | null
          response_url?: string | null
          status?: string
          status_url?: string | null
          task_id?: string | null
          updated_at?: string
          user_id?: string
          video_url?: string | null
        }
        Relationships: []
      }
      persona_projects: {
        Row: {
          created_at: string
          current_insights: string | null
          generated_content: string | null
          geo_focus: string | null
          id: string
          industry: string | null
          price_point: string | null
          product_service: string | null
          target_market: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          current_insights?: string | null
          generated_content?: string | null
          geo_focus?: string | null
          id?: string
          industry?: string | null
          price_point?: string | null
          product_service?: string | null
          target_market?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          current_insights?: string | null
          generated_content?: string | null
          geo_focus?: string | null
          id?: string
          industry?: string | null
          price_point?: string | null
          product_service?: string | null
          target_market?: string | null
          user_id?: string
        }
        Relationships: []
      }
      post_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          parent_comment_id: string | null
          post_id: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          post_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reactions: {
        Row: {
          created_at: string
          id: string
          post_id: string
          reaction_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          reaction_type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          reaction_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          affiliate_link: string | null
          available_invites: number
          avatar_url: string | null
          created_at: string | null
          display_name: string | null
          email: string
          id: string
          referrer_affiliate_link: string | null
          signup_source: string | null
          total_prompts_transformed: number | null
        }
        Insert: {
          affiliate_link?: string | null
          available_invites?: number
          avatar_url?: string | null
          created_at?: string | null
          display_name?: string | null
          email: string
          id: string
          referrer_affiliate_link?: string | null
          signup_source?: string | null
          total_prompts_transformed?: number | null
        }
        Update: {
          affiliate_link?: string | null
          available_invites?: number
          avatar_url?: string | null
          created_at?: string | null
          display_name?: string | null
          email?: string
          id?: string
          referrer_affiliate_link?: string | null
          signup_source?: string | null
          total_prompts_transformed?: number | null
        }
        Relationships: []
      }
      prompt_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          parent_comment_id: string | null
          prompt_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          prompt_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          prompt_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prompt_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "prompt_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prompt_comments_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "prompts"
            referencedColumns: ["id"]
          },
        ]
      }
      prompt_ratings: {
        Row: {
          created_at: string | null
          id: string
          prompt_id: string
          rating: number
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          prompt_id: string
          rating: number
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          prompt_id?: string
          rating?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prompt_ratings_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "prompts"
            referencedColumns: ["id"]
          },
        ]
      }
      prompts: {
        Row: {
          average_rating: number | null
          category: string | null
          complexity_level: string | null
          copy_count: number
          created_at: string | null
          enhanced_prompt: string
          id: string
          image_url: string | null
          is_public: boolean
          original_prompt: string
          rating_count: number | null
          rating_sum: number | null
          share_slug: string | null
          techniques_used: Json | null
          title: string | null
          usage_notes: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          average_rating?: number | null
          category?: string | null
          complexity_level?: string | null
          copy_count?: number
          created_at?: string | null
          enhanced_prompt: string
          id?: string
          image_url?: string | null
          is_public?: boolean
          original_prompt: string
          rating_count?: number | null
          rating_sum?: number | null
          share_slug?: string | null
          techniques_used?: Json | null
          title?: string | null
          usage_notes?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          average_rating?: number | null
          category?: string | null
          complexity_level?: string | null
          copy_count?: number
          created_at?: string | null
          enhanced_prompt?: string
          id?: string
          image_url?: string | null
          is_public?: boolean
          original_prompt?: string
          rating_count?: number | null
          rating_sum?: number | null
          share_slug?: string | null
          techniques_used?: Json | null
          title?: string | null
          usage_notes?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prompts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prompts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prompts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendations_given: {
        Row: {
          category: string
          competitor_example_email_id: string | null
          created_at: string | null
          expected_impact: string | null
          how_to_fix: string
          id: string
          my_email_id: string
          priority: string
          recommendation_text: string
          status: string | null
        }
        Insert: {
          category: string
          competitor_example_email_id?: string | null
          created_at?: string | null
          expected_impact?: string | null
          how_to_fix: string
          id?: string
          my_email_id: string
          priority: string
          recommendation_text: string
          status?: string | null
        }
        Update: {
          category?: string
          competitor_example_email_id?: string | null
          created_at?: string | null
          expected_impact?: string | null
          how_to_fix?: string
          id?: string
          my_email_id?: string
          priority?: string
          recommendation_text?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recommendations_given_competitor_example_email_id_fkey"
            columns: ["competitor_example_email_id"]
            isOneToOne: false
            referencedRelation: "competitor_emails"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_given_my_email_id_fkey"
            columns: ["my_email_id"]
            isOneToOne: false
            referencedRelation: "my_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      remembered_messages: {
        Row: {
          created_at: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "remembered_messages_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      scraper_projects: {
        Row: {
          ai_analysis_enabled: boolean
          analysis_instructions: string | null
          created_at: string
          default_format: string
          extract_main_content: boolean
          id: string
          include_screenshots: boolean
          project_name: string
          saved_urls: Json
          text_only: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_analysis_enabled?: boolean
          analysis_instructions?: string | null
          created_at?: string
          default_format?: string
          extract_main_content?: boolean
          id?: string
          include_screenshots?: boolean
          project_name: string
          saved_urls?: Json
          text_only?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_analysis_enabled?: boolean
          analysis_instructions?: string | null
          created_at?: string
          default_format?: string
          extract_main_content?: boolean
          id?: string
          include_screenshots?: boolean
          project_name?: string
          saved_urls?: Json
          text_only?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sequence_emails: {
        Row: {
          created_at: string
          delay_days: number
          delay_hours: number
          email_content: string | null
          email_project_id: string | null
          id: string
          notes: string | null
          sequence_id: string
          step_order: number
          subject_line: string | null
          trigger_condition: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          delay_days?: number
          delay_hours?: number
          email_content?: string | null
          email_project_id?: string | null
          id?: string
          notes?: string | null
          sequence_id: string
          step_order: number
          subject_line?: string | null
          trigger_condition?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          delay_days?: number
          delay_hours?: number
          email_content?: string | null
          email_project_id?: string | null
          id?: string
          notes?: string | null
          sequence_id?: string
          step_order?: number
          subject_line?: string | null
          trigger_condition?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sequence_emails_email_project_id_fkey"
            columns: ["email_project_id"]
            isOneToOne: false
            referencedRelation: "email_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sequence_emails_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string
          description: string | null
          features: Json
          id: string
          is_active: boolean
          monthly_price_cents: number
          name: string
          sort_order: number
          stripe_monthly_price_id: string | null
          stripe_yearly_price_id: string | null
          tier: string
          updated_at: string
          yearly_price_cents: number | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          features?: Json
          id?: string
          is_active?: boolean
          monthly_price_cents: number
          name: string
          sort_order?: number
          stripe_monthly_price_id?: string | null
          stripe_yearly_price_id?: string | null
          tier: string
          updated_at?: string
          yearly_price_cents?: number | null
        }
        Update: {
          created_at?: string
          description?: string | null
          features?: Json
          id?: string
          is_active?: boolean
          monthly_price_cents?: number
          name?: string
          sort_order?: number
          stripe_monthly_price_id?: string | null
          stripe_yearly_price_id?: string | null
          tier?: string
          updated_at?: string
          yearly_price_cents?: number | null
        }
        Relationships: []
      }
      suggestion_comments: {
        Row: {
          created_at: string
          id: string
          message: string
          suggestion_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          suggestion_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          suggestion_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "suggestion_comments_suggestion_id_fkey"
            columns: ["suggestion_id"]
            isOneToOne: false
            referencedRelation: "suggestions"
            referencedColumns: ["id"]
          },
        ]
      }
      suggestions: {
        Row: {
          admin_notes: string | null
          completed_at: string | null
          created_at: string
          description: string
          id: string
          is_priority: boolean | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          title: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          completed_at?: string | null
          created_at?: string
          description: string
          id?: string
          is_priority?: boolean | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          title: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string
          id?: string
          is_priority?: boolean | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      tool_conversations: {
        Row: {
          created_at: string | null
          id: string
          title: string | null
          tool_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          title?: string | null
          tool_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          title?: string | null
          tool_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_conversations_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string | null
          id: string
          role: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string | null
          id?: string
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string | null
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "tool_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "tool_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      tools: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          system_prompt: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          system_prompt: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          system_prompt?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      top_prompts: {
        Row: {
          category: string
          complexity_level: string | null
          created_at: string | null
          created_by_admin_id: string | null
          enhanced_prompt: string
          id: string
          image_url: string | null
          is_featured: boolean | null
          original_prompt: string
          techniques_used: Json | null
          title: string | null
          use_case_description: string | null
          view_count: number | null
        }
        Insert: {
          category: string
          complexity_level?: string | null
          created_at?: string | null
          created_by_admin_id?: string | null
          enhanced_prompt: string
          id?: string
          image_url?: string | null
          is_featured?: boolean | null
          original_prompt: string
          techniques_used?: Json | null
          title?: string | null
          use_case_description?: string | null
          view_count?: number | null
        }
        Update: {
          category?: string
          complexity_level?: string | null
          created_at?: string | null
          created_by_admin_id?: string | null
          enhanced_prompt?: string
          id?: string
          image_url?: string | null
          is_featured?: boolean | null
          original_prompt?: string
          techniques_used?: Json | null
          title?: string | null
          use_case_description?: string | null
          view_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "top_prompts_created_by_admin_id_fkey"
            columns: ["created_by_admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "top_prompts_created_by_admin_id_fkey"
            columns: ["created_by_admin_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      trained_loras: {
        Row: {
          completed_at: string | null
          config_url: string | null
          created_at: string
          error_message: string | null
          id: string
          learning_rate: number | null
          lora_url: string
          name: string
          status: string
          thumbnail_url: string | null
          training_steps: number | null
          trigger_phrase: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          completed_at?: string | null
          config_url?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          learning_rate?: number | null
          lora_url: string
          name: string
          status?: string
          thumbnail_url?: string | null
          training_steps?: number | null
          trigger_phrase?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          completed_at?: string | null
          config_url?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          learning_rate?: number | null
          lora_url?: string
          name?: string
          status?: string
          thumbnail_url?: string | null
          training_steps?: number | null
          trigger_phrase?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trained_loras_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      transcriptions: {
        Row: {
          created_at: string
          format_mode: string
          id: string
          target_language: string | null
          title: string
          transcript: string
          translated_text: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          format_mode?: string
          id?: string
          target_language?: string | null
          title: string
          transcript: string
          translated_text?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          format_mode?: string
          id?: string
          target_language?: string | null
          title?: string
          transcript?: string
          translated_text?: string | null
          user_id?: string
        }
        Relationships: []
      }
      usage_logs: {
        Row: {
          created_at: string
          estimated_cost_usd: number | null
          feature_type: string
          id: string
          input_tokens: number | null
          metadata: Json | null
          model_used: string | null
          output_tokens: number | null
          total_tokens: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          estimated_cost_usd?: number | null
          feature_type: string
          id?: string
          input_tokens?: number | null
          metadata?: Json | null
          model_used?: string | null
          output_tokens?: number | null
          total_tokens?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          estimated_cost_usd?: number | null
          feature_type?: string
          id?: string
          input_tokens?: number | null
          metadata?: Json | null
          model_used?: string | null
          output_tokens?: number | null
          total_tokens?: number | null
          user_id?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_id: string
          earned_at: string
          id: string
          notified: boolean
          user_id: string
        }
        Insert: {
          badge_id: string
          earned_at?: string
          id?: string
          notified?: boolean
          user_id: string
        }
        Update: {
          badge_id?: string
          earned_at?: string
          id?: string
          notified?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_comparison_settings: {
        Row: {
          api_connection_data: Json | null
          comparison_enabled: boolean | null
          created_at: string | null
          id: string
          my_email_address: string | null
          my_email_ingest_method: string | null
          selected_competitor_ids: Json | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          api_connection_data?: Json | null
          comparison_enabled?: boolean | null
          created_at?: string | null
          id?: string
          my_email_address?: string | null
          my_email_ingest_method?: string | null
          selected_competitor_ids?: Json | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          api_connection_data?: Json | null
          comparison_enabled?: boolean | null
          created_at?: string | null
          id?: string
          my_email_address?: string | null
          my_email_ingest_method?: string | null
          selected_competitor_ids?: Json | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_connected_accounts: {
        Row: {
          account_id: string
          created_at: string
          id: string
          platform: string
          profile_id: string
          user_id: string
          username: string | null
        }
        Insert: {
          account_id: string
          created_at?: string
          id?: string
          platform: string
          profile_id: string
          user_id: string
          username?: string | null
        }
        Update: {
          account_id?: string
          created_at?: string
          id?: string
          platform?: string
          profile_id?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      user_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: []
      }
      user_gamma_plans: {
        Row: {
          created_at: string
          current_month_usage: number
          last_reset_date: string
          monthly_limit: number
          plan_type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_month_usage?: number
          last_reset_date?: string
          monthly_limit?: number
          plan_type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_month_usage?: number
          last_reset_date?: string
          monthly_limit?: number
          plan_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_goals: {
        Row: {
          created_at: string | null
          current_score: number
          id: string
          metric_name: string
          status: string | null
          target_date: string | null
          target_score: number
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          current_score: number
          id?: string
          metric_name: string
          status?: string | null
          target_date?: string | null
          target_score: number
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          current_score?: number
          id?: string
          metric_name?: string
          status?: string | null
          target_date?: string | null
          target_score?: number
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_images: {
        Row: {
          created_at: string | null
          description: string | null
          download_count: number | null
          fsaos_ref: string | null
          id: string
          image_url: string
          is_public: boolean | null
          model_used: string | null
          prompt_used: string | null
          share_slug: string | null
          title: string
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          download_count?: number | null
          fsaos_ref?: string | null
          id?: string
          image_url: string
          is_public?: boolean | null
          model_used?: string | null
          prompt_used?: string | null
          share_slug?: string | null
          title: string
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          download_count?: number | null
          fsaos_ref?: string | null
          id?: string
          image_url?: string
          is_public?: boolean | null
          model_used?: string | null
          prompt_used?: string | null
          share_slug?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_images_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_images_base64_backup: {
        Row: {
          backed_up_at: string
          id: string
          image_url: string
          migrated_at: string | null
          new_url: string | null
          user_id: string
        }
        Insert: {
          backed_up_at?: string
          id: string
          image_url: string
          migrated_at?: string | null
          new_url?: string | null
          user_id: string
        }
        Update: {
          backed_up_at?: string
          id?: string
          image_url?: string
          migrated_at?: string | null
          new_url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_integrations: {
        Row: {
          auto_sync_enabled: boolean | null
          created_at: string | null
          ghl_location_id: string | null
          ghl_webhook_url: string | null
          id: string
          integration_type: string
          is_active: boolean | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          auto_sync_enabled?: boolean | null
          created_at?: string | null
          ghl_location_id?: string | null
          ghl_webhook_url?: string | null
          id?: string
          integration_type: string
          is_active?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          auto_sync_enabled?: boolean | null
          created_at?: string | null
          ghl_location_id?: string | null
          ghl_webhook_url?: string | null
          id?: string
          integration_type?: string
          is_active?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_late_profiles: {
        Row: {
          created_at: string | null
          id: string
          late_profile_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          late_profile_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          late_profile_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_scheduled_posts: {
        Row: {
          content_preview: string | null
          created_at: string
          id: string
          late_post_id: string
          scheduled_for: string | null
          user_id: string
        }
        Insert: {
          content_preview?: string | null
          created_at?: string
          id?: string
          late_post_id: string
          scheduled_for?: string | null
          user_id: string
        }
        Update: {
          content_preview?: string | null
          created_at?: string
          id?: string
          late_post_id?: string
          scheduled_for?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_streaks: {
        Row: {
          created_at: string
          current_streak: number
          id: string
          last_active_date: string | null
          last_freeze_reset: string | null
          longest_streak: number
          streak_freezes_remaining: number
          streak_freezes_used_this_month: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_streak?: number
          id?: string
          last_active_date?: string | null
          last_freeze_reset?: string | null
          longest_streak?: number
          streak_freezes_remaining?: number
          streak_freezes_used_this_month?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_streak?: number
          id?: string
          last_active_date?: string | null
          last_freeze_reset?: string | null
          longest_streak?: number
          streak_freezes_remaining?: number
          streak_freezes_used_this_month?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          status: string
          stripe_customer_id: string | null
          stripe_price_id: string | null
          stripe_subscription_id: string | null
          subscription_source: string
          subscription_tier: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean | null
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          subscription_source: string
          subscription_tier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          subscription_source?: string
          subscription_tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_video_plans: {
        Row: {
          created_at: string
          current_month_usage: number
          last_reset_date: string
          monthly_limit: number
          plan_type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_month_usage?: number
          last_reset_date?: string
          monthly_limit?: number
          plan_type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_month_usage?: number
          last_reset_date?: string
          monthly_limit?: number
          plan_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_video_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_video_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles_with_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_videos: {
        Row: {
          created_at: string | null
          description: string | null
          download_count: number | null
          duration_seconds: number | null
          fsaos_ref: string | null
          id: string
          is_public: boolean | null
          model_used: string | null
          prompt_used: string | null
          share_slug: string | null
          thumbnail_url: string | null
          title: string
          updated_at: string | null
          user_id: string
          video_url: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          download_count?: number | null
          duration_seconds?: number | null
          fsaos_ref?: string | null
          id?: string
          is_public?: boolean | null
          model_used?: string | null
          prompt_used?: string | null
          share_slug?: string | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string | null
          user_id: string
          video_url: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          download_count?: number | null
          duration_seconds?: number | null
          fsaos_ref?: string | null
          id?: string
          is_public?: boolean | null
          model_used?: string | null
          prompt_used?: string | null
          share_slug?: string | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
          video_url?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      user_xp: {
        Row: {
          created_at: string
          current_level: number
          current_xp: number
          id: string
          rank_name: string
          total_xp_earned: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_level?: number
          current_xp?: number
          id?: string
          rank_name?: string
          total_xp_earned?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_level?: number
          current_xp?: number
          id?: string
          rank_name?: string
          total_xp_earned?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vsl_projects: {
        Row: {
          annual_price: number | null
          authority: string | null
          bonuses: string | null
          case_studies: string | null
          close_style: string | null
          created_at: string
          dream_outcome: string | null
          energy_level: number | null
          generated_script: string | null
          guarantee: string | null
          id: string
          include_sections: Json | null
          is_public: boolean | null
          language_patterns: string | null
          main_benefit: string | null
          market_sophistication: number | null
          mode: string | null
          monthly_price: number | null
          objections: string | null
          opening_style: string | null
          payment_options: string | null
          price_point: string | null
          problem_solution: string | null
          product_name: string
          project_name: string
          proof_elements: string | null
          proof_type_priority: string | null
          reviews: string | null
          risk_reversal: string | null
          scarcity_element: string | null
          scientific_backing: string | null
          secondary_pains: string | null
          share_slug: string | null
          target_audience: string | null
          testimonial_count: number | null
          tone: string | null
          unique_mechanism: string | null
          updated_at: string
          urgency_scarcity: string | null
          user_id: string
          vsl_length: string | null
          what_it_does: string | null
          what_they_tried: string | null
        }
        Insert: {
          annual_price?: number | null
          authority?: string | null
          bonuses?: string | null
          case_studies?: string | null
          close_style?: string | null
          created_at?: string
          dream_outcome?: string | null
          energy_level?: number | null
          generated_script?: string | null
          guarantee?: string | null
          id?: string
          include_sections?: Json | null
          is_public?: boolean | null
          language_patterns?: string | null
          main_benefit?: string | null
          market_sophistication?: number | null
          mode?: string | null
          monthly_price?: number | null
          objections?: string | null
          opening_style?: string | null
          payment_options?: string | null
          price_point?: string | null
          problem_solution?: string | null
          product_name: string
          project_name: string
          proof_elements?: string | null
          proof_type_priority?: string | null
          reviews?: string | null
          risk_reversal?: string | null
          scarcity_element?: string | null
          scientific_backing?: string | null
          secondary_pains?: string | null
          share_slug?: string | null
          target_audience?: string | null
          testimonial_count?: number | null
          tone?: string | null
          unique_mechanism?: string | null
          updated_at?: string
          urgency_scarcity?: string | null
          user_id: string
          vsl_length?: string | null
          what_it_does?: string | null
          what_they_tried?: string | null
        }
        Update: {
          annual_price?: number | null
          authority?: string | null
          bonuses?: string | null
          case_studies?: string | null
          close_style?: string | null
          created_at?: string
          dream_outcome?: string | null
          energy_level?: number | null
          generated_script?: string | null
          guarantee?: string | null
          id?: string
          include_sections?: Json | null
          is_public?: boolean | null
          language_patterns?: string | null
          main_benefit?: string | null
          market_sophistication?: number | null
          mode?: string | null
          monthly_price?: number | null
          objections?: string | null
          opening_style?: string | null
          payment_options?: string | null
          price_point?: string | null
          problem_solution?: string | null
          product_name?: string
          project_name?: string
          proof_elements?: string | null
          proof_type_priority?: string | null
          reviews?: string | null
          risk_reversal?: string | null
          scarcity_element?: string | null
          scientific_backing?: string | null
          secondary_pains?: string | null
          share_slug?: string | null
          target_audience?: string | null
          testimonial_count?: number | null
          tone?: string | null
          unique_mechanism?: string | null
          updated_at?: string
          urgency_scarcity?: string | null
          user_id?: string
          vsl_length?: string | null
          what_it_does?: string | null
          what_they_tried?: string | null
        }
        Relationships: []
      }
      waitlist: {
        Row: {
          created_at: string
          email: string
          id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      workspace_invites: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          status: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          status?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_invites_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          id: string
          joined_at: string
          role: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          id?: string
          joined_at?: string
          role?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      xp_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          id: string
          multiplier: number
          source_id: string | null
          source_type: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          description?: string | null
          id?: string
          multiplier?: number
          source_id?: string | null
          source_type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          multiplier?: number
          source_id?: string | null
          source_type?: string
          user_id?: string
        }
        Relationships: []
      }
      youtube_script_projects: {
        Row: {
          angle: string | null
          brand_voice_id: string | null
          created_at: string | null
          generated_hooks: string[] | null
          generated_script: string | null
          id: string
          news_article_summary: string | null
          news_article_title: string | null
          news_article_url: string | null
          news_published_at: string | null
          news_source: string | null
          niche: string
          project_name: string
          script_type: string
          seo_tags: string[] | null
          target_duration: string | null
          thumbnail_ideas: string[] | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          angle?: string | null
          brand_voice_id?: string | null
          created_at?: string | null
          generated_hooks?: string[] | null
          generated_script?: string | null
          id?: string
          news_article_summary?: string | null
          news_article_title?: string | null
          news_article_url?: string | null
          news_published_at?: string | null
          news_source?: string | null
          niche: string
          project_name: string
          script_type: string
          seo_tags?: string[] | null
          target_duration?: string | null
          thumbnail_ideas?: string[] | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          angle?: string | null
          brand_voice_id?: string | null
          created_at?: string | null
          generated_hooks?: string[] | null
          generated_script?: string | null
          id?: string
          news_article_summary?: string | null
          news_article_title?: string | null
          news_article_url?: string | null
          news_published_at?: string | null
          news_source?: string | null
          niche?: string
          project_name?: string
          script_type?: string
          seo_tags?: string[] | null
          target_duration?: string | null
          thumbnail_ideas?: string[] | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "youtube_script_projects_brand_voice_id_fkey"
            columns: ["brand_voice_id"]
            isOneToOne: false
            referencedRelation: "brand_voices"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      form_submissions_safe: {
        Row: {
          added_to_sequence: boolean | null
          company: string | null
          created_at: string | null
          email_masked: string | null
          first_name: string | null
          id: string | null
          landing_page_id: string | null
          last_name: string | null
          lead_magnet_id: string | null
          lead_magnet_sent: boolean | null
          lead_magnet_sent_at: string | null
          opted_in_marketing: boolean | null
          phone_masked: string | null
          referrer: string | null
          sequence_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          added_to_sequence?: boolean | null
          company?: string | null
          created_at?: string | null
          email_masked?: never
          first_name?: string | null
          id?: string | null
          landing_page_id?: string | null
          last_name?: string | null
          lead_magnet_id?: string | null
          lead_magnet_sent?: boolean | null
          lead_magnet_sent_at?: string | null
          opted_in_marketing?: boolean | null
          phone_masked?: never
          referrer?: string | null
          sequence_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          added_to_sequence?: boolean | null
          company?: string | null
          created_at?: string | null
          email_masked?: never
          first_name?: string | null
          id?: string | null
          landing_page_id?: string | null
          last_name?: string | null
          lead_magnet_id?: string | null
          lead_magnet_sent?: boolean | null
          lead_magnet_sent_at?: string | null
          opted_in_marketing?: boolean | null
          phone_masked?: never
          referrer?: string | null
          sequence_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_submissions_landing_page_id_fkey"
            columns: ["landing_page_id"]
            isOneToOne: false
            referencedRelation: "landing_page_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_submissions_lead_magnet_id_fkey"
            columns: ["lead_magnet_id"]
            isOneToOne: false
            referencedRelation: "lead_magnet_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_submissions_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles_with_roles: {
        Row: {
          affiliate_link: string | null
          available_invites: number | null
          avatar_url: string | null
          created_at: string | null
          display_name: string | null
          email: string | null
          id: string | null
          is_admin: boolean | null
          is_beast: boolean | null
          is_elite: boolean | null
          referrer_affiliate_link: string | null
          total_prompts_transformed: number | null
        }
        Insert: {
          affiliate_link?: string | null
          available_invites?: number | null
          avatar_url?: string | null
          created_at?: string | null
          display_name?: string | null
          email?: string | null
          id?: string | null
          is_admin?: never
          is_beast?: never
          is_elite?: never
          referrer_affiliate_link?: string | null
          total_prompts_transformed?: number | null
        }
        Update: {
          affiliate_link?: string | null
          available_invites?: number | null
          avatar_url?: string | null
          created_at?: string | null
          display_name?: string | null
          email?: string | null
          id?: string | null
          is_admin?: never
          is_beast?: never
          is_elite?: never
          referrer_affiliate_link?: string | null
          total_prompts_transformed?: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_adjust_video_credits: {
        Args: { credit_adjustment: number; target_user_id: string }
        Returns: undefined
      }
      admin_delete_user: {
        Args: { target_user_id: string }
        Returns: undefined
      }
      admin_export_active_users: {
        Args: { p_days?: number }
        Returns: {
          created_at: string
          display_name: string
          email: string
          last_sign_in_at: string
          roles: string
        }[]
      }
      admin_provider_spend: {
        Args: { p_days?: number }
        Returns: {
          calls: number
          cost_usd: number
          day: string
          input_tokens: number
          output_tokens: number
          provider: string
          users: number
        }[]
      }
      award_xp: {
        Args: {
          p_amount: number
          p_description?: string
          p_source_id?: string
          p_source_type: string
          p_user_id: string
        }
        Returns: Json
      }
      calculate_level_from_xp: { Args: { xp: number }; Returns: number }
      change_user_tier: {
        Args: { new_tier: string; target_user_id: string }
        Returns: Json
      }
      check_and_award_badges: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      check_gamma_quota: { Args: { p_user_id: string }; Returns: Json }
      check_storage_infrastructure: { Args: never; Returns: Json }
      cleanup_deleted_conversations: { Args: never; Returns: undefined }
      cleanup_expired_video_jobs: { Args: never; Returns: undefined }
      cleanup_old_chat_jobs: { Args: never; Returns: undefined }
      cleanup_old_usage_logs: { Args: never; Returns: undefined }
      cleanup_stale_chat_jobs: { Args: never; Returns: undefined }
      complete_elite_signup:
        | {
            Args: { _invite_code: string; _user_id: string }
            Returns: undefined
          }
        | {
            Args: {
              _invite_code: string
              _signup_source?: string
              _user_id: string
            }
            Returns: undefined
          }
      create_default_kb_for_user: {
        Args: { _user_id: string }
        Returns: undefined
      }
      create_elite_invite_code_for_new_user: {
        Args: { _code: string; _user_id: string }
        Returns: undefined
      }
      fsaos_backfill_user: {
        Args: { p_uid: string }
        Returns: {
          kind: string
          sent: number
        }[]
      }
      fsaos_build_url: {
        Args: { p_rec: Json; p_table: string }
        Returns: string
      }
      fsaos_dlq_replay_one_user: {
        Args: { p_limit?: number; p_uid: string }
        Returns: {
          remaining: number
          replayed: number
        }[]
      }
      fsaos_dlq_replay_scoped: {
        Args: { p_limit?: number; p_uids: string[] }
        Returns: {
          replayed: number
          scanned: number
        }[]
      }
      fsaos_dlq_resolve_uid: { Args: { p_payload: Json }; Returns: string }
      fsaos_drift_probe: { Args: never; Returns: undefined }
      fsaos_emit_lifecycle_unqualified: {
        Args: { p_uid: string }
        Returns: boolean
      }
      fsaos_enqueue_auth_user: { Args: { p_uid: string }; Returns: boolean }
      fsaos_enqueue_row: {
        Args: { p_record: Json; p_table: string; p_user_id: string }
        Returns: undefined
      }
      fsaos_ingest_sweep: { Args: never; Returns: undefined }
      fsaos_lifecycle_watchdog: {
        Args: never
        Returns: {
          dlq_lifecycle_remaining: number
          queue_depth: number
          replayed: number
          sweep_calls: number
        }[]
      }
      fsaos_purge_batch: { Args: { p_limit?: number }; Returns: number }
      fsaos_purge_pending: { Args: never; Returns: number }
      fsaos_queue_depth: {
        Args: never
        Returns: {
          queue_length: number
          total_messages: number
        }[]
      }
      fsaos_queue_metrics: {
        Args: never
        Returns: unknown[]
        SetofOptions: {
          from: "*"
          to: "metrics_result"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fsaos_replay_dlq_batch: {
        Args: { p_batch?: number }
        Returns: {
          replayed: number
        }[]
      }
      generate_landing_page_slug: {
        Args: { business_name: string; project_id: string }
        Returns: string
      }
      get_affiliate_link_by_invite_code: {
        Args: { invite_code_param: string }
        Returns: string
      }
      get_affiliate_link_by_user_id: {
        Args: { _user_id: string }
        Returns: string
      }
      get_all_users_for_admin: {
        Args: never
        Returns: {
          created_at: string
          display_name: string
          email: string
          id: string
          total_prompts_transformed: number
        }[]
      }
      get_column_types: {
        Args: { table_name: string }
        Returns: {
          column_name: string
          data_type: string
        }[]
      }
      get_generated_columns: {
        Args: { table_name: string }
        Returns: {
          column_name: string
        }[]
      }
      get_primary_key: {
        Args: { table_name: string }
        Returns: {
          column_name: string
        }[]
      }
      get_prompt_master_leaderboard: {
        Args: never
        Returns: {
          average_rating: number
          display_name: string
          prompt_count: number
          score: number
          total_ratings: number
          user_id: string
        }[]
      }
      get_public_tables: {
        Args: never
        Returns: {
          table_name: string
        }[]
      }
      get_rank_name: { Args: { level: number }; Returns: string }
      get_schema_ddl: { Args: { schema_name: string }; Returns: string }
      get_user_community_stats: { Args: { p_user_id: string }; Returns: Json }
      get_video_usage: { Args: { p_user_id: string }; Returns: Json }
      grant_invites_to_all_users: {
        Args: { invite_count: number }
        Returns: undefined
      }
      grant_invites_to_user: {
        Args: { invite_count: number; target_user_id: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_copy_count: { Args: { prompt_id: string }; Returns: undefined }
      increment_prompts_transformed: {
        Args: { user_id_param: string }
        Returns: undefined
      }
      infer_provider: { Args: { p_model: string }; Returns: string }
      is_workspace_admin: {
        Args: { _user_id: string; _workspace_id: string }
        Returns: boolean
      }
      match_conversation_messages: {
        Args: {
          conversation_id_param: string
          exclude_message_ids?: string[]
          match_count?: number
          min_similarity?: number
          query_embedding: string
        }
        Returns: {
          content: string
          created_at: string
          id: string
          role: string
          similarity: number
        }[]
      }
      prune_fsaos_assertion_jti: { Args: never; Returns: undefined }
      recalculate_competitor_stats: {
        Args: { competitor_id_param: string }
        Returns: undefined
      }
      reset_monthly_token_allocation: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      search_kb_chunks: {
        Args: {
          kb_id_param: string
          match_count?: number
          query_embedding: string
        }
        Returns: {
          chunk_index: number
          content: string
          document_id: string
          id: string
          metadata: Json
          similarity: number
        }[]
      }
      search_memory: {
        Args: {
          match_count?: number
          query_embedding: string
          user_id_param: string
        }
        Returns: {
          conversation_context: string
          id: string
          similarity: number
          summary: string
        }[]
      }
      sync_subscription_to_role: {
        Args: { p_action: string; p_tier: string; p_user_id: string }
        Returns: undefined
      }
      update_user_streak: { Args: { p_user_id: string }; Returns: Json }
      use_invite_code: {
        Args: { _user_id: string; invite_code: string }
        Returns: undefined
      }
      validate_invite_code: { Args: { invite_code: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user" | "elite_member" | "beast"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user", "elite_member", "beast"],
    },
  },
} as const
