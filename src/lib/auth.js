import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'cupdoc-enterprise-default-secret-key-2026'
);

export function roleLabelFor(user) {
  if (user.role === 'HOD') return `HOD · ${user.department}`;
  if (user.role === 'MEMBER') return `Member · ${user.department}`;
  if (user.role === 'ADMIN') return 'Administrator';
  if (user.role === 'EMPLOYEE') return 'Staff · Contributor';
  return 'Staff · Read-Only';
}

export async function createSessionToken(user) {
  return new SignJWT({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    roleLabel: user.roleLabel,
    department: user.department,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(SECRET_KEY);
}

export async function getCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get('cupdoc_session')?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return payload;
  } catch {
    return null;
  }
}
