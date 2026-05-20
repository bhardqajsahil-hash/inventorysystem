import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { INR } from "@/lib/format";
import type { LucideIcon } from "lucide-react";
import { Boxes, Package, Receipt, Wallet } from "lucide-react";
import { motion } from "framer-motion";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

export const Route = createFileRoute("/_app/")({ component: Overview });

const COLORS = [
  "oklch(0.68 0.16 45)",
  "oklch(0.32 0.04 50)",
  "oklch(0.6 0.13 150)",
  "oklch(0.7 0.12 250)",
  "oklch(0.65 0.18 320)",
  "oklch(0.55 0.15 100)",
];

function Overview() {
  const { data: expenses = [] } = useQuery({
    queryKey: ["expenses"],
    queryFn: async () =>
      (await supabase.from("expenses").select("*").order("created_at", { ascending: false }))
        .data ?? [],
  });
  const { data: inventory = [] } = useQuery({
    queryKey: ["inventory"],
    queryFn: async () => {
      const { data: inventoryRows, error } = await supabase
        .from("inventory")
        .select("id, category, product_name, total_stock, created_at")
        .order("category")
        .order("product_name");
      if (error) {
        console.error("[dashboard] inventory select failed", error);
        throw error;
      }

      const { data: variantRows, error: variantError } = await supabase
        .from("inventory_variants")
        .select("id, inventory_id");
      if (variantError) {
        console.error("[dashboard] inventory variant select failed", variantError);
        throw variantError;
      }

      const variantCounts = new Map<string, number>();
      (variantRows ?? []).forEach((variant) => {
        variantCounts.set(variant.inventory_id, (variantCounts.get(variant.inventory_id) ?? 0) + 1);
      });

      return (inventoryRows ?? []).map((item) => ({
        ...item,
        variant_count: variantCounts.get(item.id) ?? 0,
      }));
    },
  });

  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalStock = inventory.reduce((sum, item) => sum + Number(item.total_stock || 0), 0);
  const totalVariants = inventory.reduce((sum, item) => sum + Number(item.variant_count || 0), 0);

  const byCategory = Object.entries(
    expenses.reduce<Record<string, number>>((acc, e) => {
      const category = e.category || "Miscellaneous";
      acc[category] = (acc[category] || 0) + Number(e.amount || 0);
      return acc;
    }, {}),
  ).map(([name, value]) => ({ name, value }));

  const byMonth = Object.entries(
    expenses.reduce<Record<string, number>>((acc, e) => {
      const d = new Date(e.expense_date || e.created_at || new Date().toISOString());
      const k = d.toLocaleString("en-IN", { month: "short", year: "2-digit" });
      acc[k] = (acc[k] || 0) + Number(e.amount);
      return acc;
    }, {}),
  )
    .map(([month, amount]) => ({ month, amount }))
    .slice(-6);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-widest text-accent">Dashboard</p>
        <h1 className="font-display text-4xl mt-1">Overview</h1>
        <p className="text-muted-foreground mt-1">
          A clear picture of your paracord business at a glance.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Wallet} label="Total Investment" value={INR(totalExpenses)} hue="primary" />
        <Stat icon={Receipt} label="Expense Entries" value={String(expenses.length)} hue="accent" />
        <Stat
          icon={Package}
          label="Inventory Items"
          value={String(inventory.length)}
          hue="primary"
        />
        <Stat
          icon={Boxes}
          label="Stock Variants"
          value={String(totalVariants || totalStock)}
          hue="success"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="font-display">Monthly Spending</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {byMonth.length === 0 ? (
              <Empty icon={Receipt} text="No expenses yet" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byMonth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.015 75)" />
                  <XAxis dataKey="month" stroke="oklch(0.5 0.02 60)" fontSize={12} />
                  <YAxis stroke="oklch(0.5 0.02 60)" fontSize={12} />
                  <Tooltip
                    formatter={(v: number) => INR(v)}
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                    }}
                  />
                  <Bar dataKey="amount" fill="oklch(0.68 0.16 45)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-display">By Category</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {byCategory.length === 0 ? (
              <Empty icon={Receipt} text="No data" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byCategory}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {byCategory.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number) => INR(v)}
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hue,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hue: "primary" | "accent" | "success" | "destructive";
}) {
  const tones: Record<string, string> = {
    primary: "bg-primary/5 text-primary",
    accent: "bg-accent/10 text-accent",
    success: "bg-success/10 text-success",
    destructive: "bg-destructive/10 text-destructive",
  };
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className={`h-9 w-9 rounded-full flex items-center justify-center ${tones[hue]}`}>
              <Icon className="h-4 w-4" />
            </span>
          </div>
          <div className="font-display text-3xl mt-3">{value}</div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
      <Icon className="h-8 w-8 mb-2 opacity-50" />
      <p className="text-sm">{text}</p>
    </div>
  );
}
