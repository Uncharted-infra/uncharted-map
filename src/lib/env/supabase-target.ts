const productionSupabaseRef = "yomiiwhwkconblcxweyj";

export function isProductionSupabaseUrl(url: string | undefined): boolean {
  if (!url) return false;
  if (url.toLowerCase().includes(productionSupabaseRef)) return true;
  try {
    return new URL(url).hostname.toLowerCase().includes(productionSupabaseRef);
  } catch {
    return false;
  }
}
