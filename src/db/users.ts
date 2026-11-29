import { and, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { servicePartners, users } from './schema.ts';

export type UserRole = 'customer' | 'partner' | 'admin';

const INITIAL_ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL || 'thefilmyaawaaz@gmail.com'
)
  .trim()
  .toLowerCase();

export async function resolveUserRole(
  email: string,
): Promise<{ role: UserRole; partnerId: number | null }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail === INITIAL_ADMIN_EMAIL) {
    return { role: 'admin', partnerId: null };
  }

  try {
    const partnerRows = await db
      .select({ id: servicePartners.id })
      .from(servicePartners)
      .where(
        and(
          eq(servicePartners.email, normalizedEmail),
          eq(servicePartners.isActive, true),
        ),
      )
      .limit(1);

    if (partnerRows.length > 0) {
      return { role: 'partner', partnerId: partnerRows[0].id };
    }
    return { role: 'customer', partnerId: null };
  } catch (error) {
    console.error('Database query failed in resolveUserRole:', error);
    throw new Error('Failed to verify user permissions.', { cause: error });
  }
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
) {
  const normalizedEmail = email.trim().toLowerCase();
  const { role, partnerId } = await resolveUserRole(normalizedEmail);

  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: displayName ?? null,
        role,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          displayName: displayName ?? null,
          role,
        },
      })
      .returning();

    return { user: result[0], partnerId };
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}
