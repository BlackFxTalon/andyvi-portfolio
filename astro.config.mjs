import { defineConfig } from "astro/config";
import icon from "astro-icon";

const pages = process.env.PORTFOLIO_TARGET === "pages";

export default defineConfig({
  site: pages ? "https://blackfxtalon.github.io" : "https://andyvi.ru",
  base: pages ? "/andyvi-portfolio" : "/",
  output: "static",

  prefetch: {
    prefetchAll: false,
    defaultStrategy: "hover",
  },

  integrations: [icon()],
});
