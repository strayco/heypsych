/**
 * The search catalog in the browser: fetched once (static JSON, cached by
 * the CDN and the browser), shared by every search box on the page.
 */
import type { SearchEntry } from "./match";

let catalog: Promise<SearchEntry[]> | null = null;

export function loadCatalog(): Promise<SearchEntry[]> {
  catalog ??= fetch("/api/search-index")
    .then((r) => (r.ok ? r.json() : { entries: [] }))
    .then((j: { entries: SearchEntry[] }) => j.entries)
    .catch(() => {
      catalog = null;
      return [];
    });
  return catalog;
}
