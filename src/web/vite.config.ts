import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Core framework
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom") ||
              id.includes("node_modules/react-router")) return "vendor";
          // Ant Design (large, split from vendor)
          if (id.includes("node_modules/antd") || id.includes("node_modules/@ant-design"))
            return "antd";
          // Charts
          if (id.includes("node_modules/recharts")) return "charts";
          // Terminal
          if (id.includes("node_modules/@xterm")) return "xterm";
          // Syntax highlighting
          if (id.includes("node_modules/react-syntax-highlighter") ||
              id.includes("node_modules/prismjs") || id.includes("node_modules/refractor"))
            return "syntax";
          // Markdown
          if (id.includes("node_modules/react-markdown") ||
              id.includes("node_modules/mdast") || id.includes("node_modules/unified"))
            return "markdown";
          // Other node_modules → common vendor
          if (id.includes("node_modules")) return "libs";
        },
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/ws": {
        target: "ws://127.0.0.1:8000",
        ws: true,
      },
    },
  },
});
