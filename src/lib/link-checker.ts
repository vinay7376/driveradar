export interface LinkCheckResult {
  url: string;
  alive: boolean;
  statusCode: number | null;
  finalUrl: string;
  checkedAt: string;
  reason: string;
}

const PRIVATE_HOST_RE =
  /^(localhost|.*\.localhost|.*\.local|.*\.internal|metadata\.google\.internal|0\.0\.0\.0)$/i;

function isPrivateIpv4(host: string): boolean {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

function isPrivateIpv6(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (!clean.includes(':')) return false;
  return (
    clean === '::1' ||
    clean === '::' ||
    clean.startsWith('fc') ||
    clean.startsWith('fd') ||
    clean.startsWith('fe80:') ||
    clean.startsWith('::ffff:127.') ||
    clean.startsWith('::ffff:10.') ||
    clean.startsWith('::ffff:169.254.') ||
    clean.startsWith('::ffff:192.168.')
  );
}

/**
 * Validates that a URL is a public HTTP(S) target safe to probe server-side.
 * Blocks loopback, RFC1918 private subnets, link-local metadata endpoints, and credentials.
 */
export function isPublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;

    const host = parsed.hostname.toLowerCase();
    if (!host || PRIVATE_HOST_RE.test(host)) return false;
    if (isPrivateIpv4(host) || isPrivateIpv6(host)) return false;
    // Require a dot in public DNS names (rejects bare single-label intranet hosts like http://admin)
    if (!host.includes('.') && !host.includes(':')) return false;
    return true;
  } catch {
    return false;
  }
}

export function classifyHttpStatus(status: number): { alive: boolean; reason: string } {
  if (status >= 200 && status < 400) return { alive: true, reason: `Live (HTTP ${status})` };
  if (status === 404 || status === 410) return { alive: false, reason: `Expired / Not Found (HTTP ${status})` };
  if (status === 403 || status === 429) {
    return { alive: true, reason: `Reachable but bot-guarded (HTTP ${status}) — verify manually` };
  }
  if (status >= 500) return { alive: false, reason: `Portal error (HTTP ${status})` };
  return { alive: false, reason: `Unexpected response (HTTP ${status})` };
}

async function probeOnce(url: string, method: 'HEAD' | 'GET', timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method,
      redirect: 'manual',
      signal: controller.signal,
      headers: method === 'GET' ? { Range: 'bytes=0-1024' } : undefined,
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkPublicJobLink(rawUrl: string, timeoutMs = 4000): Promise<LinkCheckResult> {
  const checkedAt = new Date().toISOString();
  if (!isPublicHttpUrl(rawUrl)) {
    throw new Error('Only public http:// or https:// URLs can be checked.');
  }

  let currentUrl = rawUrl.trim();
  const maxHops = 3;

  for (let hop = 0; hop <= maxHops; hop += 1) {
    let res: Response;
    try {
      res = await probeOnce(currentUrl, 'HEAD', timeoutMs);
      if (res.status === 405 || res.status === 501) {
        res = await probeOnce(currentUrl, 'GET', timeoutMs);
      }
    } catch (err) {
      const msg = err instanceof Error && err.name === 'AbortError' ? 'Timed out' : 'Network error';
      return {
        url: rawUrl,
        alive: false,
        statusCode: null,
        finalUrl: currentUrl,
        checkedAt,
        reason: msg,
      };
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) {
        return { url: rawUrl, alive: false, statusCode: res.status, finalUrl: currentUrl, checkedAt, reason: 'Broken redirect' };
      }
      const nextUrl = new URL(loc, currentUrl).toString();
      if (!isPublicHttpUrl(nextUrl)) {
        return { url: rawUrl, alive: false, statusCode: res.status, finalUrl: currentUrl, checkedAt, reason: 'Blocked unsafe redirect target' };
      }
      currentUrl = nextUrl;
      continue;
    }

    const { alive, reason } = classifyHttpStatus(res.status);
    return {
      url: rawUrl,
      alive,
      statusCode: res.status,
      finalUrl: currentUrl,
      checkedAt,
      reason,
    };
  }

  return {
    url: rawUrl,
    alive: false,
    statusCode: null,
    finalUrl: currentUrl,
    checkedAt,
    reason: 'Too many redirects',
  };
}
