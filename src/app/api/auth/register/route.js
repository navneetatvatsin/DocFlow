import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { createSessionToken, getCurrentSession, roleLabelFor } from '@/lib/auth';
import { DEPARTMENT_NAMES } from '@/lib/departments';

const ALLOWED_DEPARTMENTS = [...DEPARTMENT_NAMES, 'General Staff'];

export async function POST(req) {
  try {
    const { name, email, password, department, role, autoLogin } = await req.json();
    const session = await getCurrentSession();

    const cleanEmail = String(email || '').toLowerCase().trim();
    const cleanName = String(name || '').trim();
    const cleanDept = String(department || '').trim();
    const assignedRole = ['ADMIN', 'EMPLOYEE', 'VIEWER'].includes(role) ? role : 'EMPLOYEE';

    if (!cleanName || !cleanEmail || !password || password.length < 4) {
      return NextResponse.json(
        { error: 'Enter full name, valid email, and password (min 4 characters).' },
        { status: 400 }
      );
    }

    if (!ALLOWED_DEPARTMENTS.includes(cleanDept)) {
      return NextResponse.json({ error: 'Select a valid department.' }, { status: 400 });
    }

    // HOD (ADMIN) accounts can only be created by an existing HOD, and only for a real department.
    if (assignedRole === 'ADMIN') {
      if (session?.role !== 'ADMIN') {
        return NextResponse.json({ error: 'Only an existing HOD can create HOD accounts.' }, { status: 403 });
      }
      if (!DEPARTMENT_NAMES.includes(cleanDept)) {
        return NextResponse.json({ error: 'A HOD must belong to one of the 10 departments.' }, { status: 400 });
      }
    }

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return NextResponse.json({ error: 'Account email already exists.' }, { status: 409 });
    }

    const hashed = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        passwordHash: hashed,
        role: assignedRole,
        department: cleanDept,
      },
    });

    const sessionUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      roleLabel: roleLabelFor(user),
      department: user.department,
    };

    const response = NextResponse.json({ user: sessionUser }, { status: 201 });
    if (autoLogin !== false) {
      const token = await createSessionToken(sessionUser);
      response.cookies.set('cupdoc_session', token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24,
      });
    }
    return response;
  } catch {
    return NextResponse.json({ error: 'Failed to register employee.' }, { status: 500 });
  }
}
