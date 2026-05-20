


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."decrease_stock_after_sale"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN

    IF NEW.variant_id IS NOT NULL THEN

        UPDATE public.inventory_variants
        SET stock = stock - NEW.quantity
        WHERE id = NEW.variant_id;

    END IF;

    RETURN NEW;

END;
$$;


ALTER FUNCTION "public"."decrease_stock_after_sale"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increase_stock_after_purchase"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN

    -- Variant stock increase
    IF NEW.variant_id IS NOT NULL THEN

        UPDATE public.inventory_variants
        SET stock = stock + NEW.quantity
        WHERE id = NEW.variant_id;

    END IF;

    RETURN NEW;

END;
$$;


ALTER FUNCTION "public"."increase_stock_after_purchase"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."sync_inventory_stock"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN

    UPDATE public.inventory
    SET total_stock = (
        SELECT COALESCE(SUM(stock), 0)
        FROM public.inventory_variants
        WHERE inventory_id = COALESCE(NEW.inventory_id, OLD.inventory_id)
    )
    WHERE id = COALESCE(NEW.inventory_id, OLD.inventory_id);

    RETURN NULL;

END;
$$;


ALTER FUNCTION "public"."sync_inventory_stock"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
   NEW.updated_at = NOW();
   RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."customers" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "customer_name" "text" NOT NULL,
    "phone" "text",
    "email" "text",
    "address" "text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "created_by" "uuid"
);


ALTER TABLE "public"."customers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."expenses" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "title" "text" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "category" "text",
    "notes" "text",
    "expense_date" "date" DEFAULT CURRENT_DATE,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."expenses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."inventory" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "product_name" "text" NOT NULL,
    "category" "text",
    "total_stock" integer DEFAULT 0,
    "low_stock_threshold" integer DEFAULT 5,
    "buying_price" numeric(10,2) DEFAULT 0,
    "selling_price" numeric(10,2) DEFAULT 0,
    "description" "text",
    "image_url" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."inventory" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sales" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "customer_id" "uuid",
    "inventory_id" "uuid",
    "variant_id" "uuid",
    "quantity" integer DEFAULT 1 NOT NULL,
    "selling_price" numeric(10,2) DEFAULT 0 NOT NULL,
    "total_amount" numeric(10,2) GENERATED ALWAYS AS ((("quantity")::numeric * "selling_price")) STORED,
    "payment_status" "text" DEFAULT 'paid'::"text",
    "sale_date" "date" DEFAULT CURRENT_DATE,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "created_by" "uuid"
);


ALTER TABLE "public"."sales" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."dashboard_stats" WITH ("security_invoker"='true') AS
 SELECT ( SELECT "count"(*) AS "count"
           FROM "public"."inventory") AS "total_products",
    ( SELECT "count"(*) AS "count"
           FROM "public"."sales") AS "total_sales",
    ( SELECT COALESCE("sum"("sales"."total_amount"), (0)::numeric) AS "coalesce"
           FROM "public"."sales") AS "revenue",
    ( SELECT COALESCE("sum"("expenses"."amount"), (0)::numeric) AS "coalesce"
           FROM "public"."expenses") AS "total_expenses";


ALTER VIEW "public"."dashboard_stats" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."dealer_payments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "dealer_id" "uuid",
    "amount" numeric(10,2) NOT NULL,
    "payment_method" "text",
    "payment_date" "date" DEFAULT CURRENT_DATE,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "created_by" "uuid"
);


ALTER TABLE "public"."dealer_payments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."dealers" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "dealer_name" "text" NOT NULL,
    "contact_person" "text",
    "phone" "text",
    "email" "text",
    "address" "text",
    "notes" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."dealers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."expense_images" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "expense_id" "uuid" NOT NULL,
    "image_url" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."expense_images" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."inventory_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "inventory_id" "uuid",
    "variant_id" "uuid",
    "action_type" "text" NOT NULL,
    "quantity" integer NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "created_by" "uuid"
);


ALTER TABLE "public"."inventory_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."inventory_variants" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "inventory_id" "uuid" NOT NULL,
    "variant_name" "text" NOT NULL,
    "stock" integer DEFAULT 0,
    "buying_price" numeric(10,2) DEFAULT 0,
    "selling_price" numeric(10,2) DEFAULT 0,
    "sku" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."inventory_variants" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."purchases" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "dealer_id" "uuid",
    "inventory_id" "uuid",
    "variant_id" "uuid",
    "quantity" integer DEFAULT 1 NOT NULL,
    "buying_price" numeric(10,2) DEFAULT 0 NOT NULL,
    "total_amount" numeric(10,2) GENERATED ALWAYS AS ((("quantity")::numeric * "buying_price")) STORED,
    "purchase_date" "date" DEFAULT CURRENT_DATE,
    "notes" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."purchases" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."users" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "email" "text" NOT NULL,
    "full_name" "text",
    "role" "text" DEFAULT 'user'::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."users" OWNER TO "postgres";


ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."dealer_payments"
    ADD CONSTRAINT "dealer_payments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."dealers"
    ADD CONSTRAINT "dealers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."expense_images"
    ADD CONSTRAINT "expense_images_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."inventory_logs"
    ADD CONSTRAINT "inventory_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."inventory"
    ADD CONSTRAINT "inventory_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."inventory_variants"
    ADD CONSTRAINT "inventory_variants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."purchases"
    ADD CONSTRAINT "purchases_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sales"
    ADD CONSTRAINT "sales_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");



CREATE INDEX "idx_dealer_payments_dealer" ON "public"."dealer_payments" USING "btree" ("dealer_id");



CREATE INDEX "idx_dealers_name" ON "public"."dealers" USING "btree" ("dealer_name");



CREATE INDEX "idx_expenses_category" ON "public"."expenses" USING "btree" ("category");



CREATE INDEX "idx_expenses_date" ON "public"."expenses" USING "btree" ("expense_date");



CREATE INDEX "idx_inventory_logs_inventory" ON "public"."inventory_logs" USING "btree" ("inventory_id");



CREATE INDEX "idx_inventory_product_name" ON "public"."inventory" USING "btree" ("product_name");



CREATE INDEX "idx_inventory_variants_inventory_id" ON "public"."inventory_variants" USING "btree" ("inventory_id");



CREATE INDEX "idx_purchases_dealer" ON "public"."purchases" USING "btree" ("dealer_id");



CREATE INDEX "idx_purchases_inventory" ON "public"."purchases" USING "btree" ("inventory_id");



CREATE INDEX "idx_sales_customer" ON "public"."sales" USING "btree" ("customer_id");



CREATE INDEX "idx_sales_inventory" ON "public"."sales" USING "btree" ("inventory_id");



CREATE OR REPLACE TRIGGER "inventory_variant_delete" AFTER DELETE ON "public"."inventory_variants" FOR EACH ROW EXECUTE FUNCTION "public"."sync_inventory_stock"();



CREATE OR REPLACE TRIGGER "inventory_variant_insert" AFTER INSERT ON "public"."inventory_variants" FOR EACH ROW EXECUTE FUNCTION "public"."sync_inventory_stock"();



CREATE OR REPLACE TRIGGER "inventory_variant_update" AFTER UPDATE ON "public"."inventory_variants" FOR EACH ROW EXECUTE FUNCTION "public"."sync_inventory_stock"();



CREATE OR REPLACE TRIGGER "purchase_stock_trigger" AFTER INSERT ON "public"."purchases" FOR EACH ROW EXECUTE FUNCTION "public"."increase_stock_after_purchase"();



CREATE OR REPLACE TRIGGER "sales_stock_trigger" AFTER INSERT ON "public"."sales" FOR EACH ROW EXECUTE FUNCTION "public"."decrease_stock_after_sale"();



CREATE OR REPLACE TRIGGER "update_inventory_updated_at" BEFORE UPDATE ON "public"."inventory" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."dealer_payments"
    ADD CONSTRAINT "dealer_payments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."dealer_payments"
    ADD CONSTRAINT "dealer_payments_dealer_id_fkey" FOREIGN KEY ("dealer_id") REFERENCES "public"."dealers"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."dealers"
    ADD CONSTRAINT "dealers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."expense_images"
    ADD CONSTRAINT "expense_images_expense_id_fkey" FOREIGN KEY ("expense_id") REFERENCES "public"."expenses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."inventory"
    ADD CONSTRAINT "inventory_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."inventory_logs"
    ADD CONSTRAINT "inventory_logs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."inventory_logs"
    ADD CONSTRAINT "inventory_logs_inventory_id_fkey" FOREIGN KEY ("inventory_id") REFERENCES "public"."inventory"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."inventory_logs"
    ADD CONSTRAINT "inventory_logs_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "public"."inventory_variants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."inventory_variants"
    ADD CONSTRAINT "inventory_variants_inventory_id_fkey" FOREIGN KEY ("inventory_id") REFERENCES "public"."inventory"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."purchases"
    ADD CONSTRAINT "purchases_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."purchases"
    ADD CONSTRAINT "purchases_dealer_id_fkey" FOREIGN KEY ("dealer_id") REFERENCES "public"."dealers"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."purchases"
    ADD CONSTRAINT "purchases_inventory_id_fkey" FOREIGN KEY ("inventory_id") REFERENCES "public"."inventory"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."purchases"
    ADD CONSTRAINT "purchases_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "public"."inventory_variants"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."sales"
    ADD CONSTRAINT "sales_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."sales"
    ADD CONSTRAINT "sales_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."sales"
    ADD CONSTRAINT "sales_inventory_id_fkey" FOREIGN KEY ("inventory_id") REFERENCES "public"."inventory"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."sales"
    ADD CONSTRAINT "sales_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "public"."inventory_variants"("id") ON DELETE SET NULL;



CREATE POLICY "Authenticated users can view users" ON "public"."users" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Users manage own customers" ON "public"."customers" TO "authenticated" USING (("created_by" = "auth"."uid"())) WITH CHECK (("created_by" = "auth"."uid"()));



CREATE POLICY "Users manage own dealer payments" ON "public"."dealer_payments" TO "authenticated" USING (("created_by" = "auth"."uid"())) WITH CHECK (("created_by" = "auth"."uid"()));



CREATE POLICY "Users manage own dealers" ON "public"."dealers" TO "authenticated" USING (("created_by" = "auth"."uid"())) WITH CHECK (("created_by" = "auth"."uid"()));



CREATE POLICY "Users manage own expense images" ON "public"."expense_images" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."expenses"
  WHERE (("expenses"."id" = "expense_images"."expense_id") AND ("expenses"."created_by" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."expenses"
  WHERE (("expenses"."id" = "expense_images"."expense_id") AND ("expenses"."created_by" = "auth"."uid"())))));



CREATE POLICY "Users manage own expenses" ON "public"."expenses" TO "authenticated" USING (("created_by" = "auth"."uid"())) WITH CHECK (("created_by" = "auth"."uid"()));



CREATE POLICY "Users manage own inventory" ON "public"."inventory" TO "authenticated" USING (("created_by" = "auth"."uid"())) WITH CHECK (("created_by" = "auth"."uid"()));



CREATE POLICY "Users manage own inventory logs" ON "public"."inventory_logs" TO "authenticated" USING (("created_by" = "auth"."uid"())) WITH CHECK (("created_by" = "auth"."uid"()));



CREATE POLICY "Users manage own inventory variants" ON "public"."inventory_variants" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."inventory"
  WHERE (("inventory"."id" = "inventory_variants"."inventory_id") AND ("inventory"."created_by" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."inventory"
  WHERE (("inventory"."id" = "inventory_variants"."inventory_id") AND ("inventory"."created_by" = "auth"."uid"())))));



CREATE POLICY "Users manage own purchases" ON "public"."purchases" TO "authenticated" USING (("created_by" = "auth"."uid"())) WITH CHECK (("created_by" = "auth"."uid"()));



CREATE POLICY "Users manage own sales" ON "public"."sales" TO "authenticated" USING (("created_by" = "auth"."uid"())) WITH CHECK (("created_by" = "auth"."uid"()));



ALTER TABLE "public"."customers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."dealer_payments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."dealers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."expense_images" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."expenses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."inventory" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."inventory_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."inventory_variants" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."purchases" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sales" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."users" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";






















































































































































GRANT ALL ON FUNCTION "public"."decrease_stock_after_sale"() TO "anon";
GRANT ALL ON FUNCTION "public"."decrease_stock_after_sale"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."decrease_stock_after_sale"() TO "service_role";



GRANT ALL ON FUNCTION "public"."increase_stock_after_purchase"() TO "anon";
GRANT ALL ON FUNCTION "public"."increase_stock_after_purchase"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."increase_stock_after_purchase"() TO "service_role";



GRANT ALL ON FUNCTION "public"."sync_inventory_stock"() TO "anon";
GRANT ALL ON FUNCTION "public"."sync_inventory_stock"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."sync_inventory_stock"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";


















GRANT ALL ON TABLE "public"."customers" TO "anon";
GRANT ALL ON TABLE "public"."customers" TO "authenticated";
GRANT ALL ON TABLE "public"."customers" TO "service_role";



GRANT ALL ON TABLE "public"."expenses" TO "anon";
GRANT ALL ON TABLE "public"."expenses" TO "authenticated";
GRANT ALL ON TABLE "public"."expenses" TO "service_role";



GRANT ALL ON TABLE "public"."inventory" TO "anon";
GRANT ALL ON TABLE "public"."inventory" TO "authenticated";
GRANT ALL ON TABLE "public"."inventory" TO "service_role";



GRANT ALL ON TABLE "public"."sales" TO "anon";
GRANT ALL ON TABLE "public"."sales" TO "authenticated";
GRANT ALL ON TABLE "public"."sales" TO "service_role";



GRANT ALL ON TABLE "public"."dashboard_stats" TO "anon";
GRANT ALL ON TABLE "public"."dashboard_stats" TO "authenticated";
GRANT ALL ON TABLE "public"."dashboard_stats" TO "service_role";



GRANT ALL ON TABLE "public"."dealer_payments" TO "anon";
GRANT ALL ON TABLE "public"."dealer_payments" TO "authenticated";
GRANT ALL ON TABLE "public"."dealer_payments" TO "service_role";



GRANT ALL ON TABLE "public"."dealers" TO "anon";
GRANT ALL ON TABLE "public"."dealers" TO "authenticated";
GRANT ALL ON TABLE "public"."dealers" TO "service_role";



GRANT ALL ON TABLE "public"."expense_images" TO "anon";
GRANT ALL ON TABLE "public"."expense_images" TO "authenticated";
GRANT ALL ON TABLE "public"."expense_images" TO "service_role";



GRANT ALL ON TABLE "public"."inventory_logs" TO "anon";
GRANT ALL ON TABLE "public"."inventory_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."inventory_logs" TO "service_role";



GRANT ALL ON TABLE "public"."inventory_variants" TO "anon";
GRANT ALL ON TABLE "public"."inventory_variants" TO "authenticated";
GRANT ALL ON TABLE "public"."inventory_variants" TO "service_role";



GRANT ALL ON TABLE "public"."purchases" TO "anon";
GRANT ALL ON TABLE "public"."purchases" TO "authenticated";
GRANT ALL ON TABLE "public"."purchases" TO "service_role";



GRANT ALL ON TABLE "public"."users" TO "anon";
GRANT ALL ON TABLE "public"."users" TO "authenticated";
GRANT ALL ON TABLE "public"."users" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































