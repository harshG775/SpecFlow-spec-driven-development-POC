import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

const apiPort = process.env.SPECFLOW_PORT ?? "4317";

export default defineConfig({
    plugins: lazyPlugins(() => [react(), tailwindcss()]),
    resolve: { tsconfigPaths: true },
    server: { proxy: { "/api": `http://127.0.0.1:${apiPort}` } },
});
