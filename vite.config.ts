import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  envPrefix: ["NEXT_PUBLIC_", "VITE_"],
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: false,
      generatedRouteTree: "./src/routeTree.gen.ts",
    }),
    react(),
    tsConfigPaths(),
    tailwindcss(),
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          router: ["@tanstack/react-router", "@tanstack/react-query"],
          supabase: ["@supabase/supabase-js"],
          charts: ["recharts"],
          ui: ["@radix-ui/react-dialog", "@radix-ui/react-select", "lucide-react"],
        },
      },
    },
  },
});
