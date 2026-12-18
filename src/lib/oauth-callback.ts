/**
 * True when a URL carries the result of an OAuth sign-in: session tokens or a
 * code in the query/fragment, or an error from the provider.
 */
export function hasOAuthResponse(href: string): boolean {
  let url: URL;
  try {
    url = new URL(href, "http://localhost");
  } catch {
    return false;
  }
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));
  if (fragment.get("access_token") || fragment.get("refresh_token")) return true;
  if (url.searchParams.get("code")) return true;
  if (fragment.get("error") || fragment.get("error_description")) return true;
  if (url.searchParams.get("error_description") || url.searchParams.get("error_code")) return true;
  return false;
}
