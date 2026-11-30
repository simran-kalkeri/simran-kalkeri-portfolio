// Static build for GitHub Pages: npm run build:pages  ->  dist/pages (this folder is static-site/)
// The site is served from https://simran-kalkeri.github.io/simran-kalkeri-portfolio/, hence the base path.
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";

const here = fileURLToPath(new URL(".", import.meta.url));

const config = {
  root: here,
  base: process.env.PAGES_BASE ?? "/simran-kalkeri-portfolio/",
  publicDir: fileURLToPath(new URL("../public", import.meta.url)),
  plugins: [react()],
  build: {
    outDir: fileURLToPath(new URL("../dist/pages", import.meta.url)),
    emptyOutDir: true,
  },
};

export default config;
