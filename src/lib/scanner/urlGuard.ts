const PRIVATE_IPV4_PATTERNS = [
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
  /^100\.(6[4-9]|[7-9][0-9]|1[0-1][0-9]|12[0-7])\./,
];

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "0.0.0.0",
  "::1",
  "[::1]",
  "::",
  "[::]",
  "metadata.google.internal",
  "169.254.169.254",
]);

function isBlockedIpv6OrEncodedHost(host: string): boolean {
  const unbracketed = host.replace(/^\[|\]$/g, "").toLowerCase();

  // Block IPv6 loopback, unspecified, link-local (fe80::), unique local (fc00::/7), or IPv4-mapped (::ffff:)
  if (unbracketed.includes(":")) {
    if (
      unbracketed === "::1" ||
      unbracketed === "::" ||
      /^fe[89ab][0-9a-f]:/i.test(unbracketed) ||
      /^f[cd][0-9a-f]{2}:/i.test(unbracketed) ||
      unbracketed.startsWith("::ffff:")
    ) {
      return true;
    }
  }

  // Block bare numeric / hex / octal IPv4 encodings (e.g. 2130706433, 0x7f000001, 0177.0.0.1)
  if (/^\d+$/.test(unbracketed) || /^0x[0-9a-f]+$/i.test(unbracketed)) {
    return true;
  }
  const dottedParts = unbracketed.split(".");
  if (
    dottedParts.length === 4 &&
    dottedParts.every((p) => /^0[0-7]+$/.test(p) || /^0x[0-9a-f]+$/i.test(p))
  ) {
    return true;
  }

  return false;
}

export interface SafeUrlResult {
  ok: true;
  url: URL;
  origin: string;
  hostname: string;
}

export interface UnsafeUrlResult {
  ok: false;
  error: string;
}

export function validateAndNormalizeStoreUrl(
  rawInput: string
): SafeUrlResult | UnsafeUrlResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Enter a Shopify store domain or URL to run a checkup.",
    };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed.replace(/^\/+/, "")}`;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    return {
      ok: false,
      error:
        "That does not look like a valid store URL (example: allbirds.com).",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      ok: false,
      error: "Only public HTTP or HTTPS store URLs can be checked.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  const bareHost = host.replace(/^\[|\]$/g, "");
  if (!host || (!host.includes(".") && !bareHost.includes(":"))) {
    return {
      ok: false,
      error: "Please include a full public domain name (example: yourstore.com).",
    };
  }

  if (
    BLOCKED_HOSTNAMES.has(host) ||
    BLOCKED_HOSTNAMES.has(bareHost) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost") ||
    PRIVATE_IPV4_PATTERNS.some((rx) => rx.test(bareHost)) ||
    isBlockedIpv6OrEncodedHost(host)
  ) {
    return {
      ok: false,
      error: "Private, loopback, and local network addresses cannot be audited.",
    };
  }

  // Strip hash noise while preserving storefront paths if supplied
  parsed.hash = "";

  return {
    ok: true,
    url: parsed,
    origin: parsed.origin,
    hostname: host,
  };
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * Fetches a public URL while validating every redirect hop against private/local SSRF targets.
 */
export async function safeFetch(
  inputUrl: string,
  init: RequestInit = {},
  maxRedirects = 4
): Promise<Response> {
  let currentUrl = inputUrl;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = validateAndNormalizeStoreUrl(currentUrl);
    if (!check.ok) {
      throw new Error(check.error);
    }

    const res = await fetch(check.url.toString(), {
      ...init,
      redirect: "manual",
    });

    if (REDIRECT_STATUSES.has(res.status)) {
      const location = res.headers.get("location");
      if (!location) {
        return res;
      }
      if (hop === maxRedirects) {
        throw new Error("Storefront redirected too many times.");
      }
      const nextUrl = new URL(location, check.url.toString()).toString();
      const nextCheck = validateAndNormalizeStoreUrl(nextUrl);
      if (!nextCheck.ok) {
        throw new Error("Storefront redirected to an invalid or private address.");
      }
      currentUrl = nextCheck.url.toString();
      continue;
    }

    // Preserve final resolved URL on Response-compatible wrapper when followed manually
    if (!res.url && typeof Object.defineProperty === "function") {
      try {
        Object.defineProperty(res, "url", {
          value: check.url.toString(),
          configurable: true,
        });
      } catch {
        // Ignore non-configurable url property on native Response
      }
    }
    return res;
  }

  throw new Error("Storefront redirected too many times.");
}
