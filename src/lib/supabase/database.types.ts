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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          bool_value: boolean | null
          key: string
          updated_at: string
        }
        Insert: {
          bool_value?: boolean | null
          key: string
          updated_at?: string
        }
        Update: {
          bool_value?: boolean | null
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      availability_rules: {
        Row: {
          active: boolean
          created_at: string
          end_minute: number
          field_id: string
          id: string
          price: number | null
          slot_minutes: number
          start_minute: number
          weekday: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          end_minute: number
          field_id: string
          id?: string
          price?: number | null
          slot_minutes?: number
          start_minute: number
          weekday: number
        }
        Update: {
          active?: boolean
          created_at?: string
          end_minute?: number
          field_id?: string
          id?: string
          price?: number | null
          slot_minutes?: number
          start_minute?: number
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "availability_rules_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
        ]
      }
      cms_operators: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cms_pages: {
        Row: {
          author_name: string | null
          body_html: string
          body_json: Json
          canonical_url: string | null
          category: string | null
          created_at: string
          headline: string | null
          is_template: boolean
          json_ld: Json | null
          meta_description: string | null
          noindex: boolean
          og_image_url: string | null
          page_css: string | null
          page_js: string | null
          page_type: string
          published_at: string | null
          slug: string
          status: string
          template_label: string | null
          title: string
          updated_at: string
        }
        Insert: {
          author_name?: string | null
          body_html?: string
          body_json?: Json
          canonical_url?: string | null
          category?: string | null
          created_at?: string
          headline?: string | null
          is_template?: boolean
          json_ld?: Json | null
          meta_description?: string | null
          noindex?: boolean
          og_image_url?: string | null
          page_css?: string | null
          page_js?: string | null
          page_type?: string
          published_at?: string | null
          slug: string
          status?: string
          template_label?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          author_name?: string | null
          body_html?: string
          body_json?: Json
          canonical_url?: string | null
          category?: string | null
          created_at?: string
          headline?: string | null
          is_template?: boolean
          json_ld?: Json | null
          meta_description?: string | null
          noindex?: boolean
          og_image_url?: string | null
          page_css?: string | null
          page_js?: string | null
          page_type?: string
          published_at?: string | null
          slug?: string
          status?: string
          template_label?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      facilities: {
        Row: {
          address: string | null
          city: string | null
          contact_phone: string | null
          created_at: string
          facility_type: string | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          offerings: Json | null
          operating_model: string
          photo_url: string | null
          source: string | null
          status: Database["public"]["Enums"]["facility_status"]
          tier: number | null
          timezone: string
          verified: boolean
          verified_at: string | null
          verified_by: string | null
          zip: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          contact_phone?: string | null
          created_at?: string
          facility_type?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          offerings?: Json | null
          operating_model?: string
          photo_url?: string | null
          source?: string | null
          status?: Database["public"]["Enums"]["facility_status"]
          tier?: number | null
          timezone?: string
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
          zip?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          contact_phone?: string | null
          created_at?: string
          facility_type?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          offerings?: Json | null
          operating_model?: string
          photo_url?: string | null
          source?: string | null
          status?: Database["public"]["Enums"]["facility_status"]
          tier?: number | null
          timezone?: string
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
          zip?: string | null
        }
        Relationships: []
      }
      facility_claims: {
        Row: {
          claimant_name: string
          claimant_role: string
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          facility_id: string
          id: string
          message: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        Insert: {
          claimant_name: string
          claimant_role: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          facility_id: string
          id?: string
          message?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          claimant_name?: string
          claimant_role?: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          facility_id?: string
          id?: string
          message?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facility_claims_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      facility_managers: {
        Row: {
          created_at: string
          facility_id: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          facility_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          facility_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facility_managers_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      field_blackouts: {
        Row: {
          created_at: string
          ends_at: string
          field_id: string
          id: string
          reason: string | null
          starts_at: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          field_id: string
          id?: string
          reason?: string | null
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          field_id?: string
          id?: string
          reason?: string | null
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "field_blackouts_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
        ]
      }
      fields: {
        Row: {
          created_at: string
          default_price: number
          facility_id: string
          id: string
          is_active: boolean
          name: string
          size: string
          surface: string | null
        }
        Insert: {
          created_at?: string
          default_price?: number
          facility_id: string
          id?: string
          is_active?: boolean
          name: string
          size: string
          surface?: string | null
        }
        Update: {
          created_at?: string
          default_price?: number
          facility_id?: string
          id?: string
          is_active?: boolean
          name?: string
          size?: string
          surface?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fields_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      game_stats: {
        Row: {
          assists: number
          clean_sheet: boolean
          created_at: string
          goals: number
          id: string
          match_id: string
          player_id: string
          result: string | null
          self_rating: number | null
        }
        Insert: {
          assists?: number
          clean_sheet?: boolean
          created_at?: string
          goals?: number
          id?: string
          match_id: string
          player_id: string
          result?: string | null
          self_rating?: number | null
        }
        Update: {
          assists?: number
          clean_sheet?: boolean
          created_at?: string
          goals?: number
          id?: string
          match_id?: string
          player_id?: string
          result?: string | null
          self_rating?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "game_stats_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      host_applications: {
        Row: {
          agreed_conduct: boolean
          agreed_liability: boolean
          city: string | null
          created_at: string
          id: string
          intended_frequency: string | null
          is_adult: boolean
          message: string | null
          phone: string | null
          postal_code: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        Insert: {
          agreed_conduct?: boolean
          agreed_liability?: boolean
          city?: string | null
          created_at?: string
          id?: string
          intended_frequency?: string | null
          is_adult?: boolean
          message?: string | null
          phone?: string | null
          postal_code?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          agreed_conduct?: boolean
          agreed_liability?: boolean
          city?: string | null
          created_at?: string
          id?: string
          intended_frequency?: string | null
          is_adult?: boolean
          message?: string | null
          phone?: string | null
          postal_code?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      host_ratings: {
        Row: {
          created_at: string
          host_id: string
          id: string
          match_id: string
          rater_id: string
          stars: number
        }
        Insert: {
          created_at?: string
          host_id: string
          id?: string
          match_id: string
          rater_id: string
          stars: number
        }
        Update: {
          created_at?: string
          host_id?: string
          id?: string
          match_id?: string
          rater_id?: string
          stars?: number
        }
        Relationships: [
          {
            foreignKeyName: "host_ratings_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          cancellation_reason: string | null
          created_at: string
          description: string | null
          gender_mix: string
          host_id: string
          id: string
          min_players: number
          player_cap: number
          price_per_player: number | null
          skill_level: string
          slot_id: string
          status: string
        }
        Insert: {
          cancellation_reason?: string | null
          created_at?: string
          description?: string | null
          gender_mix: string
          host_id: string
          id?: string
          min_players?: number
          player_cap: number
          price_per_player?: number | null
          skill_level: string
          slot_id: string
          status?: string
        }
        Update: {
          cancellation_reason?: string | null
          created_at?: string
          description?: string | null
          gender_mix?: string
          host_id?: string
          id?: string
          min_players?: number
          player_cap?: number
          price_per_player?: number | null
          skill_level?: string
          slot_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: true
            referencedRelation: "slots"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_game_creation_audit: {
        Row: {
          actor_id: string
          client_key: string
          completed_at: string | null
          created_at: string
          host_id: string
          match_id: string | null
          request_data: Json
          request_sha256: string
          slot_id: string
        }
        Insert: {
          actor_id: string
          client_key: string
          completed_at?: string | null
          created_at?: string
          host_id: string
          match_id?: string | null
          request_data: Json
          request_sha256: string
          slot_id: string
        }
        Update: {
          actor_id?: string
          client_key?: string
          completed_at?: string | null
          created_at?: string
          host_id?: string
          match_id?: string | null
          request_data?: Json
          request_sha256?: string
          slot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_game_creation_audit_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          disputed_at: string | null
          failed_at: string | null
          id: string
          match_id: string
          player_id: string
          refund_error: string | null
          refund_status: string | null
          refunded_at: string | null
          refunded_cents: number
          status: string
          stripe_payment_intent_id: string | null
          stripe_refund_id: string | null
        }
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          disputed_at?: string | null
          failed_at?: string | null
          id?: string
          match_id: string
          player_id: string
          refund_error?: string | null
          refund_status?: string | null
          refunded_at?: string | null
          refunded_cents?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_refund_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          disputed_at?: string | null
          failed_at?: string | null
          id?: string
          match_id?: string
          player_id?: string
          refund_error?: string | null
          refund_status?: string | null
          refunded_at?: string | null
          refunded_cents?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_refund_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_operators: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          host_rating: number | null
          host_rating_count: number
          hosted_games_count: number
          id: string
          is_admin: boolean
          is_host: boolean
          preferred_position: string | null
          skill_level: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          host_rating?: number | null
          host_rating_count?: number
          hosted_games_count?: number
          id: string
          is_admin?: boolean
          is_host?: boolean
          preferred_position?: string | null
          skill_level?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          host_rating?: number | null
          host_rating_count?: number
          hosted_games_count?: number
          id?: string
          is_admin?: boolean
          is_host?: boolean
          preferred_position?: string | null
          skill_level?: string | null
        }
        Relationships: []
      }
      reservations: {
        Row: {
          created_at: string
          id: string
          match_id: string
          note: string | null
          payment_status: string
          player_id: string
          position: string
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          match_id: string
          note?: string | null
          payment_status?: string
          player_id: string
          position?: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          match_id?: string
          note?: string | null
          payment_status?: string
          player_id?: string
          position?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_faqs: {
        Row: {
          answer: string
          id: string
          page_group: string
          question: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          answer: string
          id?: string
          page_group: string
          question: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          answer?: string
          id?: string
          page_group?: string
          question?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      seo_page_meta: {
        Row: {
          description: string | null
          path: string
          title: string | null
          updated_at: string
        }
        Insert: {
          description?: string | null
          path: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          description?: string | null
          path?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      seo_resource_pillars: {
        Row: {
          anchor: string
          intro: string[]
          meta_description: string
          quick_answer: string
          sections: Json
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        Insert: {
          anchor: string
          intro?: string[]
          meta_description: string
          quick_answer: string
          sections?: Json
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          anchor?: string
          intro?: string[]
          meta_description?: string
          quick_answer?: string
          sections?: Json
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      seo_resource_spokes: {
        Row: {
          anchor: string
          date_published: string
          meta_description: string
          pillar_slug: string
          quick_answer: string
          sections: Json
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        Insert: {
          anchor: string
          date_published?: string
          meta_description: string
          pillar_slug: string
          quick_answer: string
          sections?: Json
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          anchor?: string
          date_published?: string
          meta_description?: string
          pillar_slug?: string
          quick_answer?: string
          sections?: Json
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "seo_resource_spokes_pillar_slug_fkey"
            columns: ["pillar_slug"]
            isOneToOne: false
            referencedRelation: "seo_resource_pillars"
            referencedColumns: ["slug"]
          },
        ]
      }
      slots: {
        Row: {
          base_price: number
          created_at: string
          end_time: string
          facility_id: string
          field_id: string | null
          field_size: string
          id: string
          start_time: string
          status: string
        }
        Insert: {
          base_price: number
          created_at?: string
          end_time: string
          facility_id: string
          field_id?: string | null
          field_size: string
          id?: string
          start_time: string
          status?: string
        }
        Update: {
          base_price?: number
          created_at?: string
          end_time?: string
          facility_id?: string
          field_id?: string | null
          field_size?: string
          id?: string
          start_time?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "slots_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slots_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_leads: {
        Row: {
          city: string | null
          contact_name: string | null
          created_at: string
          email: string
          facility_name: string
          id: string
          message: string | null
          phone: string | null
          source: string | null
          status: string
        }
        Insert: {
          city?: string | null
          contact_name?: string | null
          created_at?: string
          email: string
          facility_name: string
          id?: string
          message?: string | null
          phone?: string | null
          source?: string | null
          status?: string
        }
        Update: {
          city?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string
          facility_name?: string
          id?: string
          message?: string | null
          phone?: string | null
          source?: string | null
          status?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_add_manager: {
        Args: { p_email: string; p_facility_id: string; p_role?: string }
        Returns: undefined
      }
      admin_create_facility: {
        Args: { p_address: string; p_city: string; p_name: string }
        Returns: string
      }
      admin_review_host_application: {
        Args: { p_application_id: string; p_approve: boolean }
        Returns: undefined
      }
      admin_set_host: {
        Args: { p_email: string; p_value: boolean }
        Returns: undefined
      }
      assert_can_manage_facility: {
        Args: { p_facility_id: string }
        Returns: undefined
      }
      can_manage_facility: { Args: { p_facility_id: string }; Returns: boolean }
      can_manage_field: { Args: { p_field_id: string }; Returns: boolean }
      cancel_match_cleanup: {
        Args: { p_match_id: string; p_reason: string }
        Returns: undefined
      }
      count_functions_named: { Args: { p_name: string }; Returns: number }
      create_facility_full: { Args: { payload: Json }; Returns: string }
      delete_cms_page: { Args: { p_slug: string }; Returns: undefined }
      delete_seo_faq: { Args: { p_id: string }; Returns: undefined }
      delete_seo_page_meta: { Args: { p_path: string }; Returns: undefined }
      delete_seo_pillar: { Args: { p_slug: string }; Returns: undefined }
      delete_seo_spoke: {
        Args: { p_pillar_slug: string; p_slug: string }
        Returns: undefined
      }
      facility_dashboard: {
        Args: { p_facility_id: string }
        Returns: {
          claimed_matches_upcoming: number
          confirmed_players_7d: number
          fill_rate_7d: number
          upcoming_open_slots: number
        }[]
      }
      facility_earnings_summary: {
        Args: { p_facility_id: string; p_period: string }
        Returns: {
          games_run: number
          gross_cents: number
          period_start: string
          players_served: number
          recovered_offpeak_cents: number
          refunded_cents: number
          unsold_cents: number
        }[]
      }
      facility_id_from_object: {
        Args: { object_name: string }
        Returns: string
      }
      facility_utilization: {
        Args: { p_facility_id: string; p_weeks?: number }
        Returns: {
          claimed_count: number
          dow: number
          field_id: string
          field_name: string
          filled_count: number
          gross_cents: number
          hour_start: number
          sellout_count: number
          slot_count: number
          unsold_cents: number
        }[]
      }
      generate_slots: { Args: { days_ahead?: number }; Returns: number }
      get_cms_page: {
        Args: { p_slug: string }
        Returns: {
          author_name: string
          body_html: string
          body_json: Json
          canonical_url: string
          category: string
          headline: string
          is_template: boolean
          json_ld: Json
          meta_description: string
          noindex: boolean
          og_image_url: string
          page_css: string
          page_js: string
          page_type: string
          published_at: string
          slug: string
          status: string
          template_label: string
          title: string
          updated_at: string
        }[]
      }
      get_seo_page_meta: {
        Args: { p_path: string }
        Returns: {
          description: string
          title: string
        }[]
      }
      host_match: {
        Args: {
          p_description: string
          p_gender_mix: string
          p_min_players: number
          p_player_cap: number
          p_skill_level: string
          p_slot_id: string
        }
        Returns: string
      }
      host_update_match: {
        Args: {
          p_description?: string
          p_gender_mix?: string
          p_match_id: string
          p_min_players?: number
          p_player_cap?: number
          p_skill_level?: string
        }
        Returns: undefined
      }
      is_admin: { Args: never; Returns: boolean }
      is_cms_operator: { Args: never; Returns: boolean }
      is_facility_manager: { Args: { f_id: string }; Returns: boolean }
      is_peak_hour: { Args: { dow: number; hour: number }; Returns: boolean }
      is_portal_admin: { Args: { uid?: string }; Returns: boolean }
      is_portal_operator: { Args: never; Returns: boolean }
      list_all_cms_pages: {
        Args: never
        Returns: {
          category: string
          is_template: boolean
          noindex: boolean
          page_type: string
          published_at: string
          slug: string
          status: string
          template_label: string
          title: string
          updated_at: string
        }[]
      }
      list_claimable_facilities: {
        Args: { p_query?: string }
        Returns: {
          address: string
          already_claimed: boolean
          city: string
          id: string
          name: string
        }[]
      }
      list_facility_claims: {
        Args: never
        Returns: {
          claimant_name: string
          claimant_role: string
          contact_email: string
          contact_phone: string
          created_at: string
          facility_city: string
          facility_id: string
          facility_name: string
          id: string
          message: string
          review_note: string
          reviewed_at: string
          status: string
          user_id: string
        }[]
      }
      list_managed_facilities: {
        Args: never
        Returns: {
          address: string | null
          city: string | null
          contact_phone: string | null
          created_at: string
          facility_type: string | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          offerings: Json | null
          operating_model: string
          photo_url: string | null
          source: string | null
          status: Database["public"]["Enums"]["facility_status"]
          tier: number | null
          timezone: string
          verified: boolean
          verified_at: string | null
          verified_by: string | null
          zip: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "facilities"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_published_cms_pages: {
        Args: never
        Returns: {
          category: string
          noindex: boolean
          published_at: string
          slug: string
          title: string
          updated_at: string
        }[]
      }
      list_seo_faqs: {
        Args: { p_group: string }
        Returns: {
          answer: string
          id: string
          question: string
          sort_order: number
        }[]
      }
      list_seo_pillars: {
        Args: never
        Returns: {
          anchor: string
          intro: string[]
          meta_description: string
          quick_answer: string
          sections: Json
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }[]
      }
      list_seo_spokes: {
        Args: { p_pillar_slug?: string }
        Returns: {
          anchor: string
          date_published: string
          meta_description: string
          pillar_slug: string
          quick_answer: string
          sections: Json
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }[]
      }
      list_unverified_facilities: {
        Args: never
        Returns: {
          address: string | null
          city: string | null
          contact_phone: string | null
          created_at: string
          facility_type: string | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          offerings: Json | null
          photo_url: string | null
          source: string | null
          status: Database["public"]["Enums"]["facility_status"]
          tier: number | null
          timezone: string
          verified: boolean
          verified_at: string | null
          verified_by: string | null
          zip: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "facilities"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      match_is_free: { Args: { p_match_id: string }; Returns: boolean }
      matches_below_minimum: {
        Args: never
        Returns: {
          confirmed: number
          match_id: string
          min_players: number
        }[]
      }
      my_facility_claim: {
        Args: never
        Returns: {
          claimant_name: string
          claimant_role: string
          contact_email: string
          contact_phone: string
          created_at: string
          facility_city: string
          facility_id: string
          facility_name: string
          id: string
          message: string
          review_note: string
          reviewed_at: string
          status: string
          user_id: string
        }[]
      }
      portal_create_booked_game: {
        Args: {
          p_description: string
          p_duration_minutes: number
          p_facility_id: string
          p_field_cost: number
          p_field_size: string
          p_gender_mix: string
          p_host_id: string
          p_idempotency_key: string
          p_local_date: string
          p_local_start: string
          p_min_players: number
          p_player_cap: number
          p_skill_level: string
        }
        Returns: string
      }
      portal_create_booked_venue: {
        Args: {
          p_address: string
          p_city: string
          p_name: string
          p_timezone: string
        }
        Returns: string
      }
      portal_list_upcoming_games: {
        Args: never
        Returns: {
          match_id: string
          facility_name: string
          facility_timezone: string
          field_name: string
          field_size: string
          start_time: string
          end_time: string
          host_id: string
          host_name: string | null
          skill_level: string
          gender_mix: string
          player_cap: number
          min_players: number
          status: string
          price_per_player: number | null
          joined_count: number
          paid_count: number
          operator_created: boolean
        }[]
      }
      portal_list_bookable_facilities: {
        Args: never
        Returns: {
          city: string
          facility_id: string
          last_field_cost: number
          last_field_size: string
          name: string
          timezone: string
          upcoming_game_count: number
        }[]
      }
      portal_create_assigned_game: {
        Args: {
          p_description: string
          p_gender_mix: string
          p_host_id: string
          p_idempotency_key: string
          p_min_players: number
          p_player_cap: number
          p_skill_level: string
          p_slot_id: string
        }
        Returns: string
      }
      portal_list_approved_hosts: {
        Args: never
        Returns: {
          display_name: string
          host_rating: number
          hosted_games_count: number
          user_id: string
        }[]
      }
      portal_list_host_applications: {
        Args: { p_status?: string }
        Returns: {
          agreed_conduct: boolean
          agreed_liability: boolean
          application_id: string
          city: string | null
          created_at: string
          display_name: string | null
          email: string | null
          intended_frequency: string | null
          is_adult: boolean
          message: string | null
          phone: string | null
          postal_code: string | null
          review_note: string | null
          reviewed_at: string | null
          status: string
          user_id: string
        }[]
      }
      portal_list_open_game_slots: {
        Args: never
        Returns: {
          base_price: number
          end_time: string
          facility_id: string
          facility_name: string
          facility_timezone: string
          field_id: string
          field_name: string
          field_size: string
          slot_id: string
          start_time: string
        }[]
      }
      portal_list_upcoming_assigned_games: {
        Args: never
        Returns: {
          end_time: string
          facility_name: string
          facility_timezone: string
          field_name: string
          field_size: string
          gender_mix: string
          host_id: string
          host_name: string
          match_id: string
          min_players: number
          player_cap: number
          price_per_player: number
          skill_level: string
          start_time: string
          status: string
        }[]
      }
      portal_review_host_application: {
        Args: {
          p_application_id: string
          p_approve: boolean
          p_note?: string
        }
        Returns: undefined
      }
      publish_facility: { Args: { p_facility_id: string }; Returns: undefined }
      recompute_hosted_games: { Args: never; Returns: undefined }
      regenerate_slots: { Args: { p_field_id: string }; Returns: number }
      review_facility_claim: {
        Args: { p_approve: boolean; p_claim_id: string; p_note?: string }
        Returns: undefined
      }
      set_cms_page_status: {
        Args: { p_slug: string; p_status: string }
        Returns: undefined
      }
      submit_facility_claim: {
        Args: {
          p_email: string
          p_facility_id: string
          p_message: string
          p_name: string
          p_phone: string
          p_role: string
        }
        Returns: string
      }
      submit_venue_lead: { Args: { p: Json }; Returns: string }
      update_facility_metadata: {
        Args: {
          p_address: string
          p_city: string
          p_facility_id: string
          p_facility_type: string
          p_name: string
          p_offerings: Json
          p_tier: number
          p_zip: string
        }
        Returns: undefined
      }
      submit_host_application: {
        Args: {
          p_agreed_conduct: boolean
          p_agreed_liability: boolean
          p_city: string
          p_intended_frequency: string
          p_is_adult: boolean
          p_message: string
          p_phone: string
          p_postal_code: string
        }
        Returns: string
      }
      update_slot_price: {
        Args: { p_new_price: number; p_slot_id: string }
        Returns: undefined
      }
      upsert_cms_page: {
        Args: {
          p_author_name?: string
          p_body_html: string
          p_body_json: Json
          p_canonical_url?: string
          p_category?: string
          p_headline?: string
          p_is_template?: boolean
          p_json_ld?: Json
          p_meta_description: string
          p_noindex?: boolean
          p_og_image_url: string
          p_page_css?: string
          p_page_js?: string
          p_page_type?: string
          p_slug: string
          p_status: string
          p_template_label?: string
          p_title: string
        }
        Returns: undefined
      }
      upsert_seo_faq: {
        Args: {
          p_answer: string
          p_group: string
          p_id?: string
          p_question: string
          p_sort_order?: number
        }
        Returns: string
      }
      upsert_seo_page_meta: {
        Args: { p_description: string; p_path: string; p_title: string }
        Returns: undefined
      }
      upsert_seo_pillar: {
        Args: {
          p_anchor: string
          p_intro: string[]
          p_meta_description: string
          p_quick_answer: string
          p_sections: Json
          p_slug: string
          p_sort_order?: number
          p_title: string
        }
        Returns: undefined
      }
      upsert_seo_spoke: {
        Args: {
          p_anchor: string
          p_date_published?: string
          p_meta_description: string
          p_pillar_slug: string
          p_quick_answer: string
          p_sections: Json
          p_slug: string
          p_sort_order?: number
          p_title: string
        }
        Returns: undefined
      }
      verify_facility: {
        Args: { p_facility_id: string; p_verified: boolean }
        Returns: undefined
      }
    }
    Enums: {
      facility_status: "draft" | "active" | "archived"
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
      facility_status: ["draft", "active", "archived"],
    },
  },
} as const
