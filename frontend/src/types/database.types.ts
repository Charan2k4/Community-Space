export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      account_restrictions: {
        Row: {
          created_at: string;
          reason: string;
          restricted_by: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          reason: string;
          restricted_by?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          reason?: string;
          restricted_by?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "account_restrictions_restricted_by_fkey";
            columns: ["restricted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "account_restrictions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_audit_logs: {
        Row: {
          action: string;
          admin_id: string | null;
          admin_name: string;
          context: Json | null;
          created_at: string;
          entity_id: string | null;
          entity_label: string;
          entity_type: string;
          id: number;
          new_state: Json | null;
          previous_state: Json | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          admin_id?: string | null;
          admin_name?: string;
          context?: Json | null;
          created_at?: string;
          entity_id?: string | null;
          entity_label?: string;
          entity_type: string;
          id?: never;
          new_state?: Json | null;
          previous_state?: Json | null;
        };
        Update: {
          action?: string;
          admin_id?: string | null;
          admin_name?: string;
          context?: Json | null;
          created_at?: string;
          entity_id?: string | null;
          entity_label?: string;
          entity_type?: string;
          id?: never;
          new_state?: Json | null;
          previous_state?: Json | null;
        };
        Relationships: [];
      };
      bookings: {
        Row: {
          activity_description: string;
          actual_attendees: number | null;
          additional_note: string | null;
          booking_date: string;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          community_programme: boolean | null;
          created_at: string;
          decided_by: string | null;
          decision_at: string | null;
          end_time: string;
          expected_attendees: number;
          id: string;
          organization_id: string | null;
          outcome_recorded_at: string | null;
          outcome_recorded_by: string | null;
          owner_response: string | null;
          purpose: Database["public"]["Enums"]["space_purpose"];
          requester_id: string | null;
          resources_required: string[];
          slot: unknown;
          space_id: string;
          start_time: string;
          status: Database["public"]["Enums"]["booking_status"];
          took_place: boolean | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          activity_description: string;
          actual_attendees?: number | null;
          additional_note?: string | null;
          booking_date: string;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          community_programme?: boolean | null;
          created_at?: string;
          decided_by?: string | null;
          decision_at?: string | null;
          end_time: string;
          expected_attendees: number;
          id?: string;
          organization_id?: string | null;
          outcome_recorded_at?: string | null;
          outcome_recorded_by?: string | null;
          owner_response?: string | null;
          purpose: Database["public"]["Enums"]["space_purpose"];
          requester_id?: string | null;
          resources_required?: string[];
          slot?: never;
          space_id: string;
          start_time: string;
          status?: Database["public"]["Enums"]["booking_status"];
          took_place?: boolean | null;
          updated_at?: string;
        };
        Update: {
          activity_description?: string;
          actual_attendees?: number | null;
          additional_note?: string | null;
          booking_date?: string;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          community_programme?: boolean | null;
          created_at?: string;
          decided_by?: string | null;
          decision_at?: string | null;
          end_time?: string;
          expected_attendees?: number;
          id?: string;
          organization_id?: string | null;
          outcome_recorded_at?: string | null;
          outcome_recorded_by?: string | null;
          owner_response?: string | null;
          purpose?: Database["public"]["Enums"]["space_purpose"];
          requester_id?: string | null;
          resources_required?: string[];
          slot?: never;
          space_id?: string;
          start_time?: string;
          status?: Database["public"]["Enums"]["booking_status"];
          took_place?: boolean | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_cancelled_by_fkey";
            columns: ["cancelled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_outcome_recorded_by_fkey";
            columns: ["outcome_recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      favorites: {
        Row: {
          created_at: string;
          id: string;
          space_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          space_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          space_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "favorites_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "favorites_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      listing_reviews: {
        Row: {
          action: string;
          actor_id: string | null;
          comments: string | null;
          created_at: string;
          id: string;
          space_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          comments?: string | null;
          created_at?: string;
          id?: string;
          space_id: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          comments?: string | null;
          created_at?: string;
          id?: string;
          space_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listing_reviews_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listing_reviews_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          audience: string;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          id: string;
          message: string;
          read_at: string | null;
          title: string;
          type: Database["public"]["Enums"]["notification_type"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          audience: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
          message: string;
          read_at?: string | null;
          title: string;
          type: Database["public"]["Enums"]["notification_type"];
          user_id: string;
        };
        Update: {
          audience?: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
          message?: string;
          read_at?: string | null;
          title?: string;
          type?: Database["public"]["Enums"]["notification_type"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_members: {
        Row: {
          created_at: string;
          id: string;
          membership_role: Database["public"]["Enums"]["membership_role"];
          organization_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          membership_role?: Database["public"]["Enums"]["membership_role"];
          organization_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          membership_role?: Database["public"]["Enums"]["membership_role"];
          organization_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_reviews: {
        Row: {
          comments: string | null;
          created_at: string;
          id: string;
          organization_id: string;
          status: Database["public"]["Enums"]["verification_status"];
        };
        ComputedFields: never;
        Insert: {
          comments?: string | null;
          created_at?: string;
          id?: string;
          organization_id: string;
          status: Database["public"]["Enums"]["verification_status"];
        };
        Update: {
          comments?: string | null;
          created_at?: string;
          id?: string;
          organization_id?: string;
          status?: Database["public"]["Enums"]["verification_status"];
        };
        Relationships: [
          {
            foreignKeyName: "organization_reviews_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          created_at: string;
          created_by: string | null;
          description: string | null;
          email: string | null;
          id: string;
          location: string | null;
          organization_name: string;
          organization_type: Database["public"]["Enums"]["organization_type"];
          phone: string | null;
          updated_at: string;
          verification_status: Database["public"]["Enums"]["verification_status"];
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          email?: string | null;
          id?: string;
          location?: string | null;
          organization_name: string;
          organization_type: Database["public"]["Enums"]["organization_type"];
          phone?: string | null;
          updated_at?: string;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          website?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          email?: string | null;
          id?: string;
          location?: string | null;
          organization_name?: string;
          organization_type?: Database["public"]["Enums"]["organization_type"];
          phone?: string | null;
          updated_at?: string;
          verification_status?: Database["public"]["Enums"]["verification_status"];
          website?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "organizations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_settings: {
        Row: {
          description: string | null;
          key: string;
          updated_at: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          description?: string | null;
          key: string;
          updated_at?: string;
          value: NonNullable<Json>;
        };
        Update: {
          description?: string | null;
          key?: string;
          updated_at?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          general_location: string | null;
          id: string;
          phone: string | null;
          profile_photo: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          full_name?: string;
          general_location?: string | null;
          id: string;
          phone?: string | null;
          profile_photo?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          general_location?: string | null;
          id?: string;
          phone?: string | null;
          profile_photo?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      report_notes: {
        Row: {
          author_id: string | null;
          body: string;
          created_at: string;
          id: string;
          report_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          created_at?: string;
          id?: string;
          report_id: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          created_at?: string;
          id?: string;
          report_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_notes_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "report_notes_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "reports";
            referencedColumns: ["id"];
          },
        ];
      };
      reports: {
        Row: {
          booking_id: string | null;
          category: Database["public"]["Enums"]["report_category"];
          created_at: string;
          description: string;
          id: string;
          reporter_id: string | null;
          resolution: string | null;
          resolved_at: string | null;
          space_id: string | null;
          status: Database["public"]["Enums"]["report_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id?: string | null;
          category: Database["public"]["Enums"]["report_category"];
          created_at?: string;
          description: string;
          id?: string;
          reporter_id?: string | null;
          resolution?: string | null;
          resolved_at?: string | null;
          space_id?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          updated_at?: string;
        };
        Update: {
          booking_id?: string | null;
          category?: Database["public"]["Enums"]["report_category"];
          created_at?: string;
          description?: string;
          id?: string;
          reporter_id?: string | null;
          resolution?: string | null;
          resolved_at?: string | null;
          space_id?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      space_availability: {
        Row: {
          available_date: string;
          created_at: string;
          end_time: string;
          id: string;
          is_available: boolean;
          slot: unknown;
          space_id: string;
          start_time: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          available_date: string;
          created_at?: string;
          end_time: string;
          id?: string;
          is_available?: boolean;
          slot?: never;
          space_id: string;
          start_time: string;
          updated_at?: string;
        };
        Update: {
          available_date?: string;
          created_at?: string;
          end_time?: string;
          id?: string;
          is_available?: boolean;
          slot?: never;
          space_id?: string;
          start_time?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "space_availability_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      space_enquiries: {
        Row: {
          created_at: string;
          id: string;
          message: string;
          replied_at: string | null;
          reply: string | null;
          sender_id: string;
          space_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          message: string;
          replied_at?: string | null;
          reply?: string | null;
          sender_id: string;
          space_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          message?: string;
          replied_at?: string | null;
          reply?: string | null;
          sender_id?: string;
          space_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "space_enquiries_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "space_enquiries_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      space_photos: {
        Row: {
          created_at: string;
          display_order: number;
          id: string;
          space_id: string;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_order?: number;
          id?: string;
          space_id: string;
          storage_path: string;
        };
        Update: {
          created_at?: string;
          display_order?: number;
          id?: string;
          space_id?: string;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "space_photos_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      space_unavailable_periods: {
        Row: {
          created_at: string;
          end_time: string | null;
          id: string;
          reason: string | null;
          slot: unknown;
          space_id: string;
          start_time: string | null;
          unavailable_date: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          end_time?: string | null;
          id?: string;
          reason?: string | null;
          slot?: never;
          space_id: string;
          start_time?: string | null;
          unavailable_date: string;
        };
        Update: {
          created_at?: string;
          end_time?: string | null;
          id?: string;
          reason?: string | null;
          slot?: never;
          space_id?: string;
          start_time?: string | null;
          unavailable_date?: string;
        };
        Relationships: [
          {
            foreignKeyName: "space_unavailable_periods_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      space_women_features: {
        Row: {
          childcare_available: boolean;
          created_at: string;
          id: string;
          menstrual_hygiene_available: boolean;
          privacy_features: Database["public"]["Enums"]["privacy_feature"][];
          security_features: Database["public"]["Enums"]["security_feature"][];
          space_id: string;
          updated_at: string;
          verification_status: Database["public"]["Enums"]["women_verification_status"];
          verified_at: string | null;
          verified_until: string | null;
          washroom_available: boolean;
          women_friendly: boolean;
          women_led_provider: boolean;
          women_only: boolean;
        };
        ComputedFields: never;
        Insert: {
          childcare_available?: boolean;
          created_at?: string;
          id?: string;
          menstrual_hygiene_available?: boolean;
          privacy_features?: Database["public"]["Enums"]["privacy_feature"][];
          security_features?: Database["public"]["Enums"]["security_feature"][];
          space_id: string;
          updated_at?: string;
          verification_status?: Database["public"]["Enums"]["women_verification_status"];
          verified_at?: string | null;
          verified_until?: string | null;
          washroom_available?: boolean;
          women_friendly?: boolean;
          women_led_provider?: boolean;
          women_only?: boolean;
        };
        Update: {
          childcare_available?: boolean;
          created_at?: string;
          id?: string;
          menstrual_hygiene_available?: boolean;
          privacy_features?: Database["public"]["Enums"]["privacy_feature"][];
          security_features?: Database["public"]["Enums"]["security_feature"][];
          space_id?: string;
          updated_at?: string;
          verification_status?: Database["public"]["Enums"]["women_verification_status"];
          verified_at?: string | null;
          verified_until?: string | null;
          washroom_available?: boolean;
          women_friendly?: boolean;
          women_led_provider?: boolean;
          women_only?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "space_women_features_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: true;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      spaces: {
        Row: {
          address: string;
          approved_at: string | null;
          capacity: number;
          category: Database["public"]["Enums"]["space_category"];
          city: string;
          created_at: string;
          currency: string;
          description: string;
          edited_since_review: boolean;
          facilities: Database["public"]["Enums"]["space_facility"][];
          id: string;
          latitude: number | null;
          listing_status: Database["public"]["Enums"]["listing_status"];
          longitude: number | null;
          neighbourhood: string;
          organization_id: string | null;
          owner_id: string;
          postal_code: string;
          price_amount: number | null;
          pricing_type: Database["public"]["Enums"]["pricing_type"];
          pricing_unit: Database["public"]["Enums"]["pricing_unit"] | null;
          resources: string[];
          search_vector: unknown;
          space_name: string;
          state: string;
          submitted_at: string | null;
          suitable_purposes: Database["public"]["Enums"]["space_purpose"][];
          timezone: string;
          updated_at: string;
          usage_rules: string | null;
        };
        ComputedFields: never;
        Insert: {
          address: string;
          approved_at?: string | null;
          capacity: number;
          category: Database["public"]["Enums"]["space_category"];
          city: string;
          created_at?: string;
          currency?: string;
          description: string;
          edited_since_review?: boolean;
          facilities?: Database["public"]["Enums"]["space_facility"][];
          id?: string;
          latitude?: number | null;
          listing_status?: Database["public"]["Enums"]["listing_status"];
          longitude?: number | null;
          neighbourhood: string;
          organization_id?: string | null;
          owner_id: string;
          postal_code: string;
          price_amount?: number | null;
          pricing_type?: Database["public"]["Enums"]["pricing_type"];
          pricing_unit?: Database["public"]["Enums"]["pricing_unit"] | null;
          resources?: string[];
          search_vector?: never;
          space_name: string;
          state: string;
          submitted_at?: string | null;
          suitable_purposes?: Database["public"]["Enums"]["space_purpose"][];
          timezone?: string;
          updated_at?: string;
          usage_rules?: string | null;
        };
        Update: {
          address?: string;
          approved_at?: string | null;
          capacity?: number;
          category?: Database["public"]["Enums"]["space_category"];
          city?: string;
          created_at?: string;
          currency?: string;
          description?: string;
          edited_since_review?: boolean;
          facilities?: Database["public"]["Enums"]["space_facility"][];
          id?: string;
          latitude?: number | null;
          listing_status?: Database["public"]["Enums"]["listing_status"];
          longitude?: number | null;
          neighbourhood?: string;
          organization_id?: string | null;
          owner_id?: string;
          postal_code?: string;
          price_amount?: number | null;
          pricing_type?: Database["public"]["Enums"]["pricing_type"];
          pricing_unit?: Database["public"]["Enums"]["pricing_unit"] | null;
          resources?: string[];
          search_vector?: never;
          space_name?: string;
          state?: string;
          submitted_at?: string | null;
          suitable_purposes?: Database["public"]["Enums"]["space_purpose"][];
          timezone?: string;
          updated_at?: string;
          usage_rules?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "spaces_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "spaces_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_checklist_items: {
        Row: {
          allow_not_applicable: boolean;
          claim: Database["public"]["Enums"]["verification_claim"] | null;
          evidence_required: boolean;
          guidance: string;
          is_active: boolean;
          is_required: boolean;
          key: string;
          sort_order: number;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          allow_not_applicable?: boolean;
          claim?: Database["public"]["Enums"]["verification_claim"] | null;
          evidence_required?: boolean;
          guidance?: string;
          is_active?: boolean;
          is_required?: boolean;
          key: string;
          sort_order?: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          allow_not_applicable?: boolean;
          claim?: Database["public"]["Enums"]["verification_claim"] | null;
          evidence_required?: boolean;
          guidance?: string;
          is_active?: boolean;
          is_required?: boolean;
          key?: string;
          sort_order?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      verification_events: {
        Row: {
          by_admin: boolean;
          comments: string | null;
          created_at: string;
          id: number;
          request_id: string;
          status: Database["public"]["Enums"]["verification_request_status"];
        };
        ComputedFields: never;
        Insert: {
          by_admin?: boolean;
          comments?: string | null;
          created_at?: string;
          id?: never;
          request_id: string;
          status: Database["public"]["Enums"]["verification_request_status"];
        };
        Update: {
          by_admin?: boolean;
          comments?: string | null;
          created_at?: string;
          id?: never;
          request_id?: string;
          status?: Database["public"]["Enums"]["verification_request_status"];
        };
        Relationships: [
          {
            foreignKeyName: "verification_events_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "verification_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_evidence: {
        Row: {
          created_at: string;
          file_name: string;
          id: string;
          item_key: string | null;
          mime_type: string;
          request_id: string;
          size_bytes: number;
          storage_path: string;
          uploaded_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          file_name: string;
          id?: string;
          item_key?: string | null;
          mime_type: string;
          request_id: string;
          size_bytes: number;
          storage_path: string;
          uploaded_by?: string | null;
        };
        Update: {
          created_at?: string;
          file_name?: string;
          id?: string;
          item_key?: string | null;
          mime_type?: string;
          request_id?: string;
          size_bytes?: number;
          storage_path?: string;
          uploaded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "verification_evidence_item_key_fkey";
            columns: ["item_key"];
            isOneToOne: false;
            referencedRelation: "verification_checklist_items";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "verification_evidence_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "verification_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_evidence_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_requests: {
        Row: {
          claim: Database["public"]["Enums"]["verification_claim"];
          created_at: string;
          created_by: string | null;
          decided_at: string | null;
          decision_comments: string | null;
          declared_snapshot: Json | null;
          id: string;
          missing_requirements: string[];
          provider_note: string | null;
          reviewed_by: string | null;
          space_id: string;
          status: Database["public"]["Enums"]["verification_request_status"];
          submitted_at: string | null;
          updated_at: string;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          claim: Database["public"]["Enums"]["verification_claim"];
          created_at?: string;
          created_by?: string | null;
          decided_at?: string | null;
          decision_comments?: string | null;
          declared_snapshot?: Json | null;
          id?: string;
          missing_requirements?: string[];
          provider_note?: string | null;
          reviewed_by?: string | null;
          space_id: string;
          status?: Database["public"]["Enums"]["verification_request_status"];
          submitted_at?: string | null;
          updated_at?: string;
          valid_until?: string | null;
        };
        Update: {
          claim?: Database["public"]["Enums"]["verification_claim"];
          created_at?: string;
          created_by?: string | null;
          decided_at?: string | null;
          decision_comments?: string | null;
          declared_snapshot?: Json | null;
          id?: string;
          missing_requirements?: string[];
          provider_note?: string | null;
          reviewed_by?: string | null;
          space_id?: string;
          status?: Database["public"]["Enums"]["verification_request_status"];
          submitted_at?: string | null;
          updated_at?: string;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "verification_requests_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_requests_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_requests_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_responses: {
        Row: {
          answer: Database["public"]["Enums"]["verification_answer"];
          details: string | null;
          item_key: string;
          request_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answer: Database["public"]["Enums"]["verification_answer"];
          details?: string | null;
          item_key: string;
          request_id: string;
          updated_at?: string;
        };
        Update: {
          answer?: Database["public"]["Enums"]["verification_answer"];
          details?: string | null;
          item_key?: string;
          request_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "verification_responses_item_key_fkey";
            columns: ["item_key"];
            isOneToOne: false;
            referencedRelation: "verification_checklist_items";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "verification_responses_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "verification_requests";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_my_role: {
        Args: { p_role: Database["public"]["Enums"]["app_role"] };
        Returns: undefined;
      };
      add_organization_member: {
        Args: {
          p_email: string;
          p_organization_id: string;
          p_role?: Database["public"]["Enums"]["membership_role"];
        };
        Returns: {
          created_at: string;
          id: string;
          membership_role: Database["public"]["Enums"]["membership_role"];
          organization_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "organization_members";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_search_users: {
        Args: {
          p_limit?: number;
          p_offset?: number;
          p_query?: string;
          p_restricted?: boolean;
          p_role?: Database["public"]["Enums"]["app_role"];
        };
        Returns: {
          booking_count: number;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          is_restricted: boolean;
          listing_count: number;
          organization_count: number;
          roles: Database["public"]["Enums"]["app_role"][];
          total_count: number;
        }[];
      };
      cancel_booking: {
        Args: { p_booking_id: string; p_reason?: string };
        Returns: {
          activity_description: string;
          actual_attendees: number | null;
          additional_note: string | null;
          booking_date: string;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          community_programme: boolean | null;
          created_at: string;
          decided_by: string | null;
          decision_at: string | null;
          end_time: string;
          expected_attendees: number;
          id: string;
          organization_id: string | null;
          outcome_recorded_at: string | null;
          outcome_recorded_by: string | null;
          owner_response: string | null;
          purpose: Database["public"]["Enums"]["space_purpose"];
          requester_id: string | null;
          resources_required: string[];
          slot: unknown;
          space_id: string;
          start_time: string;
          status: Database["public"]["Enums"]["booking_status"];
          took_place: boolean | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      decide_booking: {
        Args: {
          p_booking_id: string;
          p_decision: Database["public"]["Enums"]["booking_status"];
          p_response?: string;
        };
        Returns: {
          activity_description: string;
          actual_attendees: number | null;
          additional_note: string | null;
          booking_date: string;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          community_programme: boolean | null;
          created_at: string;
          decided_by: string | null;
          decision_at: string | null;
          end_time: string;
          expected_attendees: number;
          id: string;
          organization_id: string | null;
          outcome_recorded_at: string | null;
          outcome_recorded_by: string | null;
          owner_response: string | null;
          purpose: Database["public"]["Enums"]["space_purpose"];
          requester_id: string | null;
          resources_required: string[];
          slot: unknown;
          space_id: string;
          start_time: string;
          status: Database["public"]["Enums"]["booking_status"];
          took_place: boolean | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      decide_verification_request: {
        Args: {
          p_comments?: string;
          p_decision: Database["public"]["Enums"]["verification_request_status"];
          p_missing?: string[];
          p_request_id: string;
          p_valid_months?: number;
        };
        Returns: undefined;
      };
      delete_space: { Args: { p_space_id: string }; Returns: string };
      get_admin_monthly_activity: {
        Args: { p_months?: number };
        Returns: {
          booking_requests: number;
          bookings_accepted: number;
          month: string;
          new_listings: number;
          new_reports: number;
          new_users: number;
        }[];
      };
      get_admin_statistics: { Args: Record<PropertyKey, never>; Returns: Json };
      get_community_impact: {
        Args: Record<PropertyKey, never>;
        Returns: {
          organizations_supported: number;
          people_reached: number;
          programmes_hosted: number;
          spaces_shared: number;
        }[];
      };
      get_enquiry_senders: {
        Args: { p_enquiry_ids: string[] };
        Returns: {
          enquiry_id: string;
          full_name: string;
        }[];
      };
      get_space_host: {
        Args: { p_space_id: string };
        Returns: {
          full_name: string;
          member_since: string;
          profile_photo: string;
        }[];
      };
      get_space_location: {
        Args: { p_space_id: string };
        Returns: {
          address: string;
          latitude: number;
          longitude: number;
          postal_code: string;
        }[];
      };
      get_space_schedule: {
        Args: { p_from: string; p_space_id: string; p_to: string };
        Returns: {
          end_time: string;
          kind: string;
          slot_date: string;
          start_time: string;
        }[];
      };
      is_low_cost: {
        Args: {
          p_price_amount: number;
          p_pricing_type: Database["public"]["Enums"]["pricing_type"];
          p_pricing_unit: Database["public"]["Enums"]["pricing_unit"];
        };
        Returns: boolean;
      };
      record_booking_outcome: {
        Args: {
          p_actual_attendees?: number;
          p_booking_id: string;
          p_community_programme?: boolean;
          p_took_place: boolean;
        };
        Returns: undefined;
      };
      remove_organization_member: {
        Args: { p_member_id: string };
        Returns: undefined;
      };
      reply_to_enquiry: {
        Args: { p_enquiry_id: string; p_reply: string };
        Returns: undefined;
      };
      request_organization_verification: {
        Args: { p_note?: string; p_organization_id: string };
        Returns: undefined;
      };
      review_listing: {
        Args: { p_comments?: string; p_decision: string; p_space_id: string };
        Returns: Database["public"]["Enums"]["listing_status"];
      };
      review_organization: {
        Args: {
          p_comments?: string;
          p_decision: Database["public"]["Enums"]["verification_status"];
          p_organization_id: string;
        };
        Returns: undefined;
      };
      revoke_verification: {
        Args: { p_reason: string; p_space_id: string };
        Returns: undefined;
      };
      save_verification_answers: {
        Args: { p_answers: Json; p_note?: string; p_request_id: string };
        Returns: undefined;
      };
      search_spaces: {
        Args: {
          p_available_on?: string;
          p_categories?: Database["public"]["Enums"]["space_category"][];
          p_childcare?: boolean;
          p_facilities?: Database["public"]["Enums"]["space_facility"][];
          p_limit?: number;
          p_location?: string;
          p_menstrual_hygiene?: boolean;
          p_min_capacity?: number;
          p_offset?: number;
          p_organization_id?: string;
          p_price_tiers?: string[];
          p_privacy?: boolean;
          p_purposes?: Database["public"]["Enums"]["space_purpose"][];
          p_query?: string;
          p_security?: boolean;
          p_sort?: string;
          p_verified?: boolean;
          p_washroom?: boolean;
          p_women_friendly?: boolean;
          p_women_led?: boolean;
          p_women_only?: boolean;
        };
        Returns: {
          capacity: number;
          category: Database["public"]["Enums"]["space_category"];
          city: string;
          cover_photo_path: string;
          created_at: string;
          currency: string;
          facilities: Database["public"]["Enums"]["space_facility"][];
          id: string;
          is_low_cost: boolean;
          neighbourhood: string;
          organization_id: string;
          organization_name: string;
          price_amount: number;
          pricing_type: Database["public"]["Enums"]["pricing_type"];
          pricing_unit: Database["public"]["Enums"]["pricing_unit"];
          space_name: string;
          state: string;
          suitable_purposes: Database["public"]["Enums"]["space_purpose"][];
          total_count: number;
          women_friendly: boolean;
          women_led_provider: boolean;
          women_only: boolean;
          women_verification_status: Database["public"]["Enums"]["women_verification_status"];
        }[];
      };
      send_enquiry: {
        Args: { p_message: string; p_space_id: string };
        Returns: string;
      };
      set_account_restriction: {
        Args: { p_reason?: string; p_restricted: boolean; p_user_id: string };
        Returns: undefined;
      };
      start_verification_request: {
        Args: {
          p_claim: Database["public"]["Enums"]["verification_claim"];
          p_space_id: string;
        };
        Returns: string;
      };
      start_verification_review: {
        Args: { p_request_id: string };
        Returns: undefined;
      };
      submit_report: {
        Args: {
          p_booking_id?: string;
          p_category: Database["public"]["Enums"]["report_category"];
          p_description: string;
          p_space_id?: string;
        };
        Returns: string;
      };
      submit_verification_request: {
        Args: { p_request_id: string };
        Returns: undefined;
      };
      update_organization_member_role: {
        Args: {
          p_member_id: string;
          p_role: Database["public"]["Enums"]["membership_role"];
        };
        Returns: {
          created_at: string;
          id: string;
          membership_role: Database["public"]["Enums"]["membership_role"];
          organization_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "organization_members";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      update_report: {
        Args: {
          p_note?: string;
          p_provider_message?: string;
          p_report_id: string;
          p_resolution?: string;
          p_status: Database["public"]["Enums"]["report_status"];
        };
        Returns: undefined;
      };
      withdraw_verification_request: {
        Args: { p_request_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      app_role: "seeker" | "owner" | "organization_representative" | "admin";
      booking_status: "pending" | "accepted" | "rejected" | "cancelled";
      listing_status:
        | "draft"
        | "pending_approval"
        | "changes_requested"
        | "rejected"
        | "published"
        | "unpublished"
        | "archived";
      membership_role: "owner" | "admin" | "manager" | "member";
      notification_type:
        | "booking_submitted"
        | "booking_requested"
        | "booking_accepted"
        | "booking_rejected"
        | "booking_cancelled"
        | "listing_submitted"
        | "listing_updated"
        | "listing_approved"
        | "listing_changes_requested"
        | "listing_rejected"
        | "verification_submitted"
        | "verification_under_review"
        | "verification_approved"
        | "verification_changes_requested"
        | "verification_rejected"
        | "report_submitted"
        | "report_updated"
        | "organization_verification_requested"
        | "organization_reviewed"
        | "enquiry_received"
        | "enquiry_answered"
        | "account_restricted"
        | "account_restored";
      organization_type:
        | "ngo"
        | "housing_society"
        | "college"
        | "educational_institution"
        | "community_organization"
        | "other";
      pricing_type: "free" | "discounted" | "paid";
      pricing_unit: "hour" | "half_day" | "day" | "session" | "week" | "month";
      privacy_feature:
        | "private_room"
        | "separate_entrance"
        | "curtained_area"
        | "women_staff_on_site"
        | "restricted_entry"
        | "no_cctv_in_private_areas";
      report_category:
        | "misleading_listing"
        | "incorrect_facilities"
        | "inappropriate_content"
        | "suspected_fraud"
        | "safety_concern"
        | "booking_problem"
        | "other";
      report_status: "submitted" | "under_review" | "resolved" | "dismissed";
      security_feature:
        | "cctv"
        | "security_guard"
        | "female_security_staff"
        | "well_lit_access"
        | "emergency_contacts_displayed"
        | "near_public_transport"
        | "gated_premises";
      space_category:
        | "community_hall"
        | "classroom"
        | "meeting_room"
        | "auditorium"
        | "workshop_space"
        | "training_centre"
        | "office_space"
        | "open_ground"
        | "terrace"
        | "library"
        | "studio"
        | "kitchen"
        | "other";
      space_facility:
        | "wifi"
        | "projector"
        | "sound_system"
        | "microphone"
        | "whiteboard"
        | "chairs"
        | "tables"
        | "air_conditioning"
        | "fans"
        | "power_backup"
        | "drinking_water"
        | "kitchen"
        | "parking"
        | "wheelchair_access"
        | "first_aid"
        | "stage"
        | "storage";
      space_purpose:
        | "workshop"
        | "meeting"
        | "training"
        | "education"
        | "community_event"
        | "cultural_event"
        | "health_camp"
        | "sports_fitness"
        | "coworking"
        | "exhibition"
        | "skill_development"
        | "financial_literacy"
        | "vocational_training"
        | "entrepreneurship"
        | "self_help_group"
        | "networking"
        | "awareness_programme"
        | "other"
        | "womens_networking"
        | "ngo_workshop"
        | "community_outreach"
        | "social_awareness"
        | "incubation_mentoring";
      verification_answer: "yes" | "partly" | "no" | "not_applicable";
      verification_claim: "women_friendly" | "women_only";
      verification_request_status:
        | "draft"
        | "pending"
        | "under_review"
        | "changes_requested"
        | "verified"
        | "rejected"
        | "withdrawn";
      verification_status: "unverified" | "pending" | "verified" | "rejected";
      women_verification_status:
        "self_reported" | "pending" | "verified" | "rejected";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["seeker", "owner", "organization_representative", "admin"],
      booking_status: ["pending", "accepted", "rejected", "cancelled"],
      listing_status: [
        "draft",
        "pending_approval",
        "changes_requested",
        "rejected",
        "published",
        "unpublished",
        "archived",
      ],
      membership_role: ["owner", "admin", "manager", "member"],
      notification_type: [
        "booking_submitted",
        "booking_requested",
        "booking_accepted",
        "booking_rejected",
        "booking_cancelled",
        "listing_submitted",
        "listing_updated",
        "listing_approved",
        "listing_changes_requested",
        "listing_rejected",
        "verification_submitted",
        "verification_under_review",
        "verification_approved",
        "verification_changes_requested",
        "verification_rejected",
        "report_submitted",
        "report_updated",
        "organization_verification_requested",
        "organization_reviewed",
        "enquiry_received",
        "enquiry_answered",
        "account_restricted",
        "account_restored",
      ],
      organization_type: [
        "ngo",
        "housing_society",
        "college",
        "educational_institution",
        "community_organization",
        "other",
      ],
      pricing_type: ["free", "discounted", "paid"],
      pricing_unit: ["hour", "half_day", "day", "session", "week", "month"],
      privacy_feature: [
        "private_room",
        "separate_entrance",
        "curtained_area",
        "women_staff_on_site",
        "restricted_entry",
        "no_cctv_in_private_areas",
      ],
      report_category: [
        "misleading_listing",
        "incorrect_facilities",
        "inappropriate_content",
        "suspected_fraud",
        "safety_concern",
        "booking_problem",
        "other",
      ],
      report_status: ["submitted", "under_review", "resolved", "dismissed"],
      security_feature: [
        "cctv",
        "security_guard",
        "female_security_staff",
        "well_lit_access",
        "emergency_contacts_displayed",
        "near_public_transport",
        "gated_premises",
      ],
      space_category: [
        "community_hall",
        "classroom",
        "meeting_room",
        "auditorium",
        "workshop_space",
        "training_centre",
        "office_space",
        "open_ground",
        "terrace",
        "library",
        "studio",
        "kitchen",
        "other",
      ],
      space_facility: [
        "wifi",
        "projector",
        "sound_system",
        "microphone",
        "whiteboard",
        "chairs",
        "tables",
        "air_conditioning",
        "fans",
        "power_backup",
        "drinking_water",
        "kitchen",
        "parking",
        "wheelchair_access",
        "first_aid",
        "stage",
        "storage",
      ],
      space_purpose: [
        "workshop",
        "meeting",
        "training",
        "education",
        "community_event",
        "cultural_event",
        "health_camp",
        "sports_fitness",
        "coworking",
        "exhibition",
        "skill_development",
        "financial_literacy",
        "vocational_training",
        "entrepreneurship",
        "self_help_group",
        "networking",
        "awareness_programme",
        "other",
        "womens_networking",
        "ngo_workshop",
        "community_outreach",
        "social_awareness",
        "incubation_mentoring",
      ],
      verification_answer: ["yes", "partly", "no", "not_applicable"],
      verification_claim: ["women_friendly", "women_only"],
      verification_request_status: [
        "draft",
        "pending",
        "under_review",
        "changes_requested",
        "verified",
        "rejected",
        "withdrawn",
      ],
      verification_status: ["unverified", "pending", "verified", "rejected"],
      women_verification_status: [
        "self_reported",
        "pending",
        "verified",
        "rejected",
      ],
    },
  },
} as const;
