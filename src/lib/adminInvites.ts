export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailToInviteId(email: string): string {
  const clean = normalizeEmail(email);
  const bytes = new TextEncoder().encode(clean);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  const b64 = btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `inv_${b64}`;
}
