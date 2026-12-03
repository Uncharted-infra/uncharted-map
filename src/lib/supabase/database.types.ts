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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      menu_items: {
        Row: {
          available: boolean
          description: string
          id: string
          name: string
          price_cents: number
          shop_id: string
        }
        Insert: {
          available?: boolean
          description?: string
          id?: string
          name: string
          price_cents: number
          shop_id: string
        }
        Update: {
          available?: boolean
          description?: string
          id?: string
          name?: string
          price_cents?: number
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_shop_id_fkey"
            columns: ["shop_id"]
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          item_id: string
          name: string
          order_id: string
          qty: number
          shop_id: string
          unit_price_cents: number
        }
        Insert: {
          id?: string
          item_id: string
          name: string
          order_id: string
          qty: number
          shop_id: string
          unit_price_cents: number
        }
        Update: {
          id?: string
          item_id?: string
          name?: string
          order_id?: string
          qty?: number
          shop_id?: string
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_shop_id_item_id_fkey"
            columns: ["shop_id", "item_id"]
            referencedRelation: "menu_items"
            referencedColumns: ["shop_id", "id"]
          },
          {
            foreignKeyName: "order_items_shop_id_order_id_fkey"
            columns: ["shop_id", "order_id"]
            referencedRelation: "orders"
            referencedColumns: ["shop_id", "id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_at: string | null
          cancelled_at: string | null
          completed_at: string | null
          contact_consent: boolean
          currency: string
          customer_name: string
          customer_phone: string
          id: string
          payment_method: string
          pickup_ends_at: string
          pickup_location: string
          pickup_starts_at: string
          pickup_timezone: string
          placed_at: string
          ready_at: string | null
          reference: string
          shop_id: string
          status: string
          submission_key: string
          total_cents: number
        }
        Insert: {
          accepted_at?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          contact_consent: boolean
          currency?: string
          customer_name: string
          customer_phone: string
          id?: string
          payment_method?: string
          pickup_ends_at: string
          pickup_location: string
          pickup_starts_at: string
          pickup_timezone: string
          placed_at?: string
          ready_at?: string | null
          reference?: string
          shop_id: string
          status?: string
          submission_key: string
          total_cents: number
        }
        Update: {
          accepted_at?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          contact_consent?: boolean
          currency?: string
          customer_name?: string
          customer_phone?: string
          id?: string
          payment_method?: string
          pickup_ends_at?: string
          pickup_location?: string
          pickup_starts_at?: string
          pickup_timezone?: string
          placed_at?: string
          ready_at?: string | null
          reference?: string
          shop_id?: string
          status?: string
          submission_key?: string
          total_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_shop_id_fkey"
            columns: ["shop_id"]
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string | null
          role: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          name?: string | null
          role?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
          role?: string
        }
        Relationships: []
      }
      shop_members: {
        Row: {
          profile_id: string
          shop_id: string
        }
        Insert: {
          profile_id: string
          shop_id: string
        }
        Update: {
          profile_id?: string
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_members_profile_id_fkey"
            columns: ["profile_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_members_shop_id_fkey"
            columns: ["shop_id"]
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shops: {
        Row: {
          id: string
          name: string
          order_cutoff_at: string | null
          paused: boolean
          pickup_ends_at: string | null
          pickup_location: string
          pickup_starts_at: string | null
          pickup_timezone: string
          published: boolean
          response_minutes: number
          slug: string
        }
        Insert: {
          id?: string
          name: string
          order_cutoff_at?: string | null
          paused?: boolean
          pickup_ends_at?: string | null
          pickup_location?: string
          pickup_starts_at?: string | null
          pickup_timezone?: string
          published?: boolean
          response_minutes?: number
          slug: string
        }
        Update: {
          id?: string
          name?: string
          order_cutoff_at?: string | null
          paused?: boolean
          pickup_ends_at?: string | null
          pickup_location?: string
          pickup_starts_at?: string | null
          pickup_timezone?: string
          published?: boolean
          response_minutes?: number
          slug?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_pilot_storefront: { Args: { p_slug: string }; Returns: Json }
      owner_mfa_access: { Args: never; Returns: string }
      owner_mfa_cancel: { Args: { p_code_hash: string; p_session_id: string }; Returns: undefined }
      owner_mfa_reserve: {
        Args: { p_code_hash: string; p_email: string; p_session_id: string; p_user_id: string }
        Returns: Json
      }
      owner_mfa_send_state: { Args: { p_email: string; p_now: string }; Returns: Json }
      owner_mfa_verified: { Args: never; Returns: boolean }
      owner_mfa_verify: {
        Args: { p_code_hash: string; p_session_id: string; p_user_id: string }
        Returns: Json
      }
      provision_google_owner: {
        Args: { p_email: string; p_lead_id: string; p_shop_id: string; p_user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
