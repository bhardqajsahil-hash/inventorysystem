export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      customers: {
        Row: {
          id: string;
          customer_name: string;
          phone: string | null;
          email: string | null;
          address: string | null;
          notes: string | null;
          created_at: string | null;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          customer_name: string;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          notes?: string | null;
          created_at?: string | null;
          created_by?: string | null;
        };
        Update: {
          id?: string;
          customer_name?: string;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          notes?: string | null;
          created_at?: string | null;
          created_by?: string | null;
        };
        Relationships: [];
      };
      dealer_payments: {
        Row: {
          id: string;
          dealer_id: string | null;
          amount: number;
          payment_method: string | null;
          payment_date: string | null;
          notes: string | null;
          created_at: string | null;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          dealer_id?: string | null;
          amount: number;
          payment_method?: string | null;
          payment_date?: string | null;
          notes?: string | null;
          created_at?: string | null;
          created_by?: string | null;
        };
        Update: {
          id?: string;
          dealer_id?: string | null;
          amount?: number;
          payment_method?: string | null;
          payment_date?: string | null;
          notes?: string | null;
          created_at?: string | null;
          created_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "dealer_payments_dealer_id_fkey";
            columns: ["dealer_id"];
            isOneToOne: false;
            referencedRelation: "dealers";
            referencedColumns: ["id"];
          },
        ];
      };
      users: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          role: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          email: string;
          full_name?: string | null;
          role?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          role?: string | null;
          created_at?: string | null;
        };
        Relationships: [];
      };
      inventory: {
        Row: {
          id: string;
          product_name: string;
          category: string | null;
          total_stock: number | null;
          low_stock_threshold: number | null;
          buying_price: number | null;
          selling_price: number | null;
          description: string | null;
          image_url: string | null;
          created_by: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          product_name: string;
          category?: string | null;
          total_stock?: number | null;
          low_stock_threshold?: number | null;
          buying_price?: number | null;
          selling_price?: number | null;
          description?: string | null;
          image_url?: string | null;
          created_by?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          product_name?: string;
          category?: string | null;
          total_stock?: number | null;
          low_stock_threshold?: number | null;
          buying_price?: number | null;
          selling_price?: number | null;
          description?: string | null;
          image_url?: string | null;
          created_by?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      inventory_logs: {
        Row: {
          id: string;
          inventory_id: string | null;
          variant_id: string | null;
          action_type: string;
          quantity: number;
          notes: string | null;
          created_at: string | null;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          inventory_id?: string | null;
          variant_id?: string | null;
          action_type: string;
          quantity: number;
          notes?: string | null;
          created_at?: string | null;
          created_by?: string | null;
        };
        Update: {
          id?: string;
          inventory_id?: string | null;
          variant_id?: string | null;
          action_type?: string;
          quantity?: number;
          notes?: string | null;
          created_at?: string | null;
          created_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_logs_inventory_id_fkey";
            columns: ["inventory_id"];
            isOneToOne: false;
            referencedRelation: "inventory";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_logs_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "inventory_variants";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_variants: {
        Row: {
          id: string;
          inventory_id: string;
          variant_name: string;
          stock: number | null;
          buying_price: number | null;
          selling_price: number | null;
          sku: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          inventory_id: string;
          variant_name: string;
          stock?: number | null;
          buying_price?: number | null;
          selling_price?: number | null;
          sku?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          inventory_id?: string;
          variant_name?: string;
          stock?: number | null;
          buying_price?: number | null;
          selling_price?: number | null;
          sku?: string | null;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_variants_inventory_id_fkey";
            columns: ["inventory_id"];
            isOneToOne: false;
            referencedRelation: "inventory";
            referencedColumns: ["id"];
          },
        ];
      };
      expenses: {
        Row: {
          id: string;
          title: string;
          amount: number;
          category: string | null;
          notes: string | null;
          expense_date: string | null;
          created_by: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          title: string;
          amount: number;
          category?: string | null;
          notes?: string | null;
          expense_date?: string | null;
          created_by?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          title?: string;
          amount?: number;
          category?: string | null;
          notes?: string | null;
          expense_date?: string | null;
          created_by?: string | null;
          created_at?: string | null;
        };
        Relationships: [];
      };
      expense_images: {
        Row: {
          id: string;
          expense_id: string;
          image_url: string;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          expense_id: string;
          image_url: string;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          expense_id?: string;
          image_url?: string;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "expense_images_expense_id_fkey";
            columns: ["expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id"];
          },
        ];
      };
      dealers: {
        Row: {
          id: string;
          dealer_name: string;
          contact_person: string | null;
          phone: string | null;
          email: string | null;
          address: string | null;
          notes: string | null;
          created_by: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          dealer_name: string;
          contact_person?: string | null;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          dealer_name?: string;
          contact_person?: string | null;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string | null;
        };
        Relationships: [];
      };
      purchases: {
        Row: {
          id: string;
          dealer_id: string | null;
          inventory_id: string | null;
          variant_id: string | null;
          quantity: number;
          buying_price: number;
          total_amount: number | null;
          purchase_date: string | null;
          notes: string | null;
          created_by: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          dealer_id?: string | null;
          inventory_id?: string | null;
          variant_id?: string | null;
          quantity: number;
          buying_price: number;
          total_amount?: number | null;
          purchase_date?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          dealer_id?: string | null;
          inventory_id?: string | null;
          variant_id?: string | null;
          quantity?: number;
          buying_price?: number;
          total_amount?: number | null;
          purchase_date?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "purchases_dealer_id_fkey";
            columns: ["dealer_id"];
            isOneToOne: false;
            referencedRelation: "dealers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchases_inventory_id_fkey";
            columns: ["inventory_id"];
            isOneToOne: false;
            referencedRelation: "inventory";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchases_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "inventory_variants";
            referencedColumns: ["id"];
          },
        ];
      };
      sales: {
        Row: {
          id: string;
          customer_id: string | null;
          inventory_id: string | null;
          variant_id: string | null;
          quantity: number;
          selling_price: number;
          total_amount: number | null;
          payment_status: string | null;
          sale_date: string | null;
          notes: string | null;
          created_at: string | null;
          created_by: string | null;
        };
        Insert: {
          id?: string;
          customer_id?: string | null;
          inventory_id?: string | null;
          variant_id?: string | null;
          quantity: number;
          selling_price: number;
          payment_status?: string | null;
          sale_date?: string | null;
          notes?: string | null;
          created_at?: string | null;
          created_by?: string | null;
        };
        Update: {
          id?: string;
          customer_id?: string | null;
          inventory_id?: string | null;
          variant_id?: string | null;
          quantity?: number;
          selling_price?: number;
          payment_status?: string | null;
          sale_date?: string | null;
          notes?: string | null;
          created_at?: string | null;
          created_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sales_inventory_id_fkey";
            columns: ["inventory_id"];
            isOneToOne: false;
            referencedRelation: "inventory";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sales_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "inventory_variants";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      dashboard_stats: {
        Row: {
          total_products: number | null;
          total_sales: number | null;
          revenue: number | null;
          total_expenses: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DefaultSchema = Database["public"];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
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
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof Database },
  EnumName extends DefaultSchemaEnumNameOrOptions extends { schema: keyof Database }
    ? keyof Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
