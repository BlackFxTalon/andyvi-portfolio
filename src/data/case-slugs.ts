import { cases } from "./cases.ts";

/** Includes the historical redirect, which is intentionally absent from the sitemap. */
export const caseSlugs = [...cases.map(({ slug }) => slug), "autoapp"].sort();
