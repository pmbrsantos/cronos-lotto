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
      admin_audit_log: {
        Row: {
          action: string
          actor_email: string | null
          created_at: string
          details: Json | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          created_at?: string
          details?: Json | null
          id?: string
        }
        Update: {
          action?: string
          actor_email?: string | null
          created_at?: string
          details?: Json | null
          id?: string
        }
        Relationships: []
      }
      draws: {
        Row: {
          created_at: string
          draw_number: number
          executed_at: string
          id: string
          prize_pool: number
          random_seed: string | null
          winning_numbers: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draw_number: number
          executed_at?: string
          id?: string
          prize_pool: number
          random_seed?: string | null
          winning_numbers: string
        }
        Update: {
          created_at?: string
          draw_number?: number
          executed_at?: string
          id?: string
          prize_pool?: number
          random_seed?: string | null
          winning_numbers?: string
        }
        Relationships: []
      }
      payout_run_items: {
        Row: {
          address: string
          amount: number
          draw_number: number | null
          id: string
          match_count: number | null
          prize_id: string
          run_id: string
          status: string | null
          tx_hash: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          amount: number
          draw_number?: number | null
          id?: string
          match_count?: number | null
          prize_id: string
          run_id: string
          status?: string | null
          tx_hash?: string | null
        }
        Update: {
          address?: string
          amount?: number
          draw_number?: number | null
          id?: string
          match_count?: number | null
          prize_id?: string
          run_id?: string
          status?: string | null
          tx_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payout_run_items_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "payout_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_runs: {
        Row: {
          balance_before: number | null
          error: string | null
          fee_basecro: number | null
          finished_at: string | null
          id: string
          prize_count: number
          signer_address: string | null
          started_at: string
          status: string
          total_amount: number
          trigger: string
          tx_hash: string | null
        }
        ComputedFields: never
        Insert: {
          balance_before?: number | null
          error?: string | null
          fee_basecro?: number | null
          finished_at?: string | null
          id?: string
          prize_count?: number
          signer_address?: string | null
          started_at?: string
          status?: string
          total_amount?: number
          trigger?: string
          tx_hash?: string | null
        }
        Update: {
          balance_before?: number | null
          error?: string | null
          fee_basecro?: number | null
          finished_at?: string | null
          id?: string
          prize_count?: number
          signer_address?: string | null
          started_at?: string
          status?: string
          total_amount?: number
          trigger?: string
          tx_hash?: string | null
        }
        Relationships: []
      }
      prizes: {
        Row: {
          amount: number
          claimed_at: string | null
          created_at: string
          draw_id: string
          expires_at: string
          id: string
          match_count: number
          paid_at: string | null
          payout_run_id: string | null
          status: Database["public"]["Enums"]["prize_status"]
          ticket_id: string
          transaction_hash: string | null
          updated_at: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          claimed_at?: string | null
          created_at?: string
          draw_id: string
          expires_at: string
          id?: string
          match_count: number
          paid_at?: string | null
          payout_run_id?: string | null
          status?: Database["public"]["Enums"]["prize_status"]
          ticket_id: string
          transaction_hash?: string | null
          updated_at?: string
          wallet_id: string
        }
        Update: {
          amount?: number
          claimed_at?: string | null
          created_at?: string
          draw_id?: string
          expires_at?: string
          id?: string
          match_count?: number
          paid_at?: string | null
          payout_run_id?: string | null
          status?: Database["public"]["Enums"]["prize_status"]
          ticket_id?: string
          transaction_hash?: string | null
          updated_at?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prizes_draw_id_fkey"
            columns: ["draw_id"]
            isOneToOne: false
            referencedRelation: "draws"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prizes_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prizes_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          chain_rest_url: string | null
          created_at: string
          hot_wallet_address: string | null
          id: string
          jackpot_wallet_address: string | null
          minimum_prize: number
          payment_bot_mnemonic_enc: string | null
          payment_wallet_changed_at: string | null
          payout_bot_enabled: boolean
          payout_max_per_day: number
          payout_max_per_run: number
          payout_password_hash: string | null
          payout_username: string | null
          reown_project_id: string
          ticket_cost: number
          updated_at: string
          validator_address: string | null
          validator_moniker: string | null
        }
        ComputedFields: never
        Insert: {
          chain_rest_url?: string | null
          created_at?: string
          hot_wallet_address?: string | null
          id?: string
          jackpot_wallet_address?: string | null
          minimum_prize?: number
          payment_bot_mnemonic_enc?: string | null
          payment_wallet_changed_at?: string | null
          payout_bot_enabled?: boolean
          payout_max_per_day?: number
          payout_max_per_run?: number
          payout_password_hash?: string | null
          payout_username?: string | null
          reown_project_id?: string
          ticket_cost?: number
          updated_at?: string
          validator_address?: string | null
          validator_moniker?: string | null
        }
        Update: {
          chain_rest_url?: string | null
          created_at?: string
          hot_wallet_address?: string | null
          id?: string
          jackpot_wallet_address?: string | null
          minimum_prize?: number
          payment_bot_mnemonic_enc?: string | null
          payment_wallet_changed_at?: string | null
          payout_bot_enabled?: boolean
          payout_max_per_day?: number
          payout_max_per_run?: number
          payout_password_hash?: string | null
          payout_username?: string | null
          reown_project_id?: string
          ticket_cost?: number
          updated_at?: string
          validator_address?: string | null
          validator_moniker?: string | null
        }
        Relationships: []
      }
      sync_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          error: string | null
          id: string
          metadata: Json | null
          progress: number
          started_at: string | null
          status: string
          total: number
          type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          metadata?: Json | null
          progress?: number
          started_at?: string | null
          status?: string
          total?: number
          type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          metadata?: Json | null
          progress?: number
          started_at?: string | null
          status?: string
          total?: number
          type?: string
        }
        Relationships: []
      }
      tickets: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_custom: boolean
          number: string
          updated_at: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_custom?: boolean
          number: string
          updated_at?: string
          wallet_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_custom?: boolean
          number?: string
          updated_at?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
          wallet_address: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
          wallet_address?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
          wallet_address?: string | null
        }
        Relationships: []
      }
      visits: {
        Row: {
          address: string | null
          browser: string | null
          country: string | null
          created_at: string
          id: string
          ip: string | null
          platform: string
          user_agent: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          browser?: string | null
          country?: string | null
          created_at?: string
          id?: string
          ip?: string | null
          platform?: string
          user_agent?: string | null
          visitor_id: string
        }
        Update: {
          address?: string | null
          browser?: string | null
          country?: string | null
          created_at?: string
          id?: string
          ip?: string | null
          platform?: string
          user_agent?: string | null
          visitor_id?: string
        }
        Relationships: []
      }
      wallet_challenges: {
        Row: {
          account_number: string | null
          address: string
          created_at: string
          expires_at: string
          message: string
          nonce: string
          purpose: string
          sequence: string | null
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_number?: string | null
          address: string
          created_at?: string
          expires_at: string
          message: string
          nonce: string
          purpose: string
          sequence?: string | null
          used_at?: string | null
        }
        Update: {
          account_number?: string | null
          address?: string
          created_at?: string
          expires_at?: string
          message?: string
          nonce?: string
          purpose?: string
          sequence?: string | null
          used_at?: string | null
        }
        Relationships: []
      }
      wallets: {
        Row: {
          address: string
          ban_reason: string | null
          created_at: string
          id: string
          is_banned: boolean
          last_sync_at: string | null
          stake_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          ban_reason?: string | null
          created_at?: string
          id?: string
          is_banned?: boolean
          last_sync_at?: string | null
          stake_amount?: number
          updated_at?: string
        }
        Update: {
          address?: string
          ban_reason?: string | null
          created_at?: string
          id?: string
          is_banned?: boolean
          last_sync_at?: string | null
          stake_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      lotto_apply_stakes: {
        Args: { full_snapshot?: boolean; snapshot: Json }
        Returns: Json
      }
      lotto_job_token: { Args: Record<PropertyKey, never>; Returns: string }
      lotto_lock_payout: {
        Args: { _max: number; _run: string }
        Returns: {
          address: string
          amount: number
          draw_number: number
          match_count: number
          prize_id: string
        }[]
      }
      lotto_match_count: { Args: { a: string; b: string }; Returns: number }
      lotto_random_ticket: { Args: Record<PropertyKey, never>; Returns: string }
      lotto_run_draw: {
        Args: { pool: number; seed: string; winning: string }
        Returns: Json
      }
      lotto_ticket_wallets: {
        Args: { _limit: number; _offset: number; _search: string }
        Returns: {
          address: string
          newest: string
          stake_amount: number
          ticket_count: number
          total: number
        }[]
      }
    }
    Enums: {
      app_role: "SUPER_ADMIN" | "ADMIN"
      prize_status: "PENDING" | "CLAIMED" | "EXPIRED" | "CANCELLED"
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
    Enums: {
      app_role: ["SUPER_ADMIN", "ADMIN"],
      prize_status: ["PENDING", "CLAIMED", "EXPIRED", "CANCELLED"],
    },
  },
} as const
