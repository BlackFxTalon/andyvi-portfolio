export function sitePath(path: string, base = import.meta.env?.BASE_URL ?? "/"): string {
  if (!path.startsWith("/") || path.startsWith("//")) return path;
  return `${base.replace(/\/$/, "")}${path}`;
}
