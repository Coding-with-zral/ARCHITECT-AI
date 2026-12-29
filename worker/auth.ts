// A deployment-specific, server-side, high-entropy owner token. No test/default fallback.
export async function authenticateOwner(expected: string | undefined, authorization: string | undefined): Promise<200 | 401 | 503> {
  if (!expected || expected.length < 32 || expected.length > 256 || /\s/.test(expected)) return 503;
  const match = /^Bearer ([^\s]{32,256})$/.exec(authorization || '');
  if (!match) return 401;
  const encoder = new TextEncoder();
  const [left, right] = await Promise.all([expected, match[1]].map(value => crypto.subtle.digest('SHA-256', encoder.encode(value))));
  const a = new Uint8Array(left);
  const b = new Uint8Array(right);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0 ? 200 : 401;
}
