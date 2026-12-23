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
      bookings: {
        Row: {
          activity_description: string;
          additional_note: string | null;
          booking_date: string;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          created_at: string;
          decided_by: string | null;
          decision_at: string | null;
          end_time: string;
          expected_attendees: number;
          id: string;
          organization_id: string | null;
          owner_response: string | null;
          purpose: Database["public"]["Enums"]["space_purpose"];
          requester_id: string | null;
          resources_required: string[];
          slot: unknown;
          space_id: string;
          start_time: string;
          status: Database["public"]["Enums"]["booking_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          activity_description: string;
          additional_note?: string | null;
          booking_date: string;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          created_at?: string;
          decided_by?: string | null;
          decision_at?: string | null;
          end_time: string;
          expected_attendees: number;
          id?: string;
          organization_id?: string | null;
          owner_response?: string | null;
          purpose: Database["public"]["Enums"]["space_purpose"];
          requester_id?: string | null;
          resources_required?: string[];
          slot?: never;
          space_id: string;
          start_time: string;
          status?: Database["public"]["Enums"]["booking_status"];
          updated_at?: string;
        };
        Update: {
          activity_description?: string;
          additional_note?: string | null;
          booking_date?: string;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          created_at?: string;
          decided_by?: string | null;
          decision_at?: string | null;
          end_time?: string;
          expected_attendees?: number;
          id?: string;
          organization_id?: string | null;
          owner_response?: string | null;
          purpose?: Database["public"]["Enums"]["space_purpose"];
          requester_id?: string | null;
          resources_required?: string[];
          slot?: never;
          space_id?: string;
          start_time?: string;
          status?: Database["public"]["Enums"]["booking_status"];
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
          capacity: number;
          category: Database["public"]["Enums"]["space_category"];
          city: string;
          created_at: string;
          currency: string;
          description: string;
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
          suitable_purposes: Database["public"]["Enums"]["space_purpose"][];
          timezone: string;
          updated_at: string;
          usage_rules: string | null;
        };
        ComputedFields: never;
        Insert: {
          address: string;
          capacity: number;
          category: Database["public"]["Enums"]["space_category"];
          city: string;
          created_at?: string;
          currency?: string;
          description: string;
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
          suitable_purposes?: Database["public"]["Enums"]["space_purpose"][];
          timezone?: string;
          updated_at?: string;
          usage_rules?: string | null;
        };
        Update: {
          address?: string;
          capacity?: number;
          category?: Database["public"]["Enums"]["space_category"];
          city?: string;
          created_at?: string;
          currency?: string;
          description?: string;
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
      cancel_booking: {
        Args: { p_booking_id: string; p_reason?: string };
        Returns: {
          activity_description: string;
          additional_note: string | null;
          booking_date: string;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          created_at: string;
          decided_by: string | null;
          decision_at: string | null;
          end_time: string;
          expected_attendees: number;
          id: string;
          organization_id: string | null;
          owner_response: string | null;
          purpose: Database["public"]["Enums"]["space_purpose"];
          requester_id: string | null;
          resources_required: string[];
          slot: unknown;
          space_id: string;
          start_time: string;
          status: Database["public"]["Enums"]["booking_status"];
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
          additional_note: string | null;
          booking_date: string;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          created_at: string;
          decided_by: string | null;
          decision_at: string | null;
          end_time: string;
          expected_attendees: number;
          id: string;
          organization_id: string | null;
          owner_response: string | null;
          purpose: Database["public"]["Enums"]["space_purpose"];
          requester_id: string | null;
          resources_required: string[];
          slot: unknown;
          space_id: string;
          start_time: string;
          status: Database["public"]["Enums"]["booking_status"];
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      delete_space: { Args: { p_space_id: string }; Returns: string };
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
      remove_organization_member: {
        Args: { p_member_id: string };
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
    };
    Enums: {
      app_role: "seeker" | "owner" | "organization_representative" | "admin";
      booking_status: "pending" | "accepted" | "rejected" | "cancelled";
      listing_status: "draft" | "published" | "unpublished" | "archived";
      membership_role: "owner" | "admin" | "manager" | "member";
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
      listing_status: ["draft", "published", "unpublished", "archived"],
      membership_role: ["owner", "admin", "manager", "member"],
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
