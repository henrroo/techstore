/** "pedro.perez@mail.com" -> "p***@mail.com" */
export function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!domain) return '***';
  return `${user.charAt(0)}***@${domain}`;
}

/** "+573001234567" -> "*********4567" */
export function maskPhone(phone: string): string {
  const visible = phone.slice(-4);
  return `${'*'.repeat(Math.max(phone.length - 4, 0))}${visible}`;
}
