import { asc, desc, eq, or } from 'drizzle-orm';
import { db } from './index.ts';
import { appSettings, bookings, servicePartners, serviceVisits } from './schema.ts';

export interface CreatePartnerInput {
  name: string;
  email: string;
  phone: string;
  cityArea: string;
  passcodeHash?: string | null;
}

export async function listServicePartners() {
  try {
    const partners = await db
      .select({
        id: servicePartners.id,
        name: servicePartners.name,
        email: servicePartners.email,
        phone: servicePartners.phone,
        cityArea: servicePartners.cityArea,
        approvalStatus: servicePartners.approvalStatus,
        isActive: servicePartners.isActive,
        passcodeHash: servicePartners.passcodeHash,
        createdAt: servicePartners.createdAt,
      })
      .from(servicePartners)
      .orderBy(asc(servicePartners.name));

    const allBookings = await db
      .select({
        assignedPartnerId: bookings.assignedPartnerId,
        serviceStatus: bookings.serviceStatus,
      })
      .from(bookings);

    const allVisits = await db
      .select({ partnerId: serviceVisits.partnerId })
      .from(serviceVisits);

    return partners.map((partner) => {
      const assignedJobs = allBookings.filter(
        (b) => b.assignedPartnerId === partner.id,
      );
      const activeJobsCount = assignedJobs.filter(
        (b) => b.serviceStatus !== 'completed',
      ).length;
      const completedVisitsCount = allVisits.filter(
        (v) => v.partnerId === partner.id,
      ).length;

      return {
        id: partner.id,
        name: partner.name,
        email: partner.email,
        phone: partner.phone,
        cityArea: partner.cityArea,
        approvalStatus: partner.approvalStatus,
        isActive: partner.isActive,
        hasPasscode: Boolean(partner.passcodeHash),
        createdAt: partner.createdAt,
        activeJobsCount,
        completedVisitsCount,
      };
    });
  } catch (error) {
    console.error('Database query failed in listServicePartners:', error);
    throw new Error('Failed to load service partners.', { cause: error });
  }
}

export async function createOrUpdateServicePartner(input: CreatePartnerInput) {
  const normalizedEmail = input.email.trim().toLowerCase();
  try {
    const updateSet: {
      name: string;
      phone: string;
      cityArea: string;
      approvalStatus: string;
      isActive: boolean;
      passcodeHash?: string;
    } = {
      name: input.name.trim(),
      phone: input.phone.trim(),
      cityArea: input.cityArea.trim(),
      approvalStatus: 'approved',
      isActive: true,
    };

    if (input.passcodeHash) {
      updateSet.passcodeHash = input.passcodeHash;
    }

    const result = await db
      .insert(servicePartners)
      .values({
        name: input.name.trim(),
        email: normalizedEmail,
        phone: input.phone.trim(),
        cityArea: input.cityArea.trim(),
        passcodeHash: input.passcodeHash ?? null,
        approvalStatus: 'approved',
        isActive: true,
      })
      .onConflictDoUpdate({
        target: servicePartners.email,
        set: updateSet,
      })
      .returning({
        id: servicePartners.id,
        name: servicePartners.name,
        email: servicePartners.email,
        phone: servicePartners.phone,
        cityArea: servicePartners.cityArea,
        approvalStatus: servicePartners.approvalStatus,
        isActive: servicePartners.isActive,
        createdAt: servicePartners.createdAt,
      });

    return result[0];
  } catch (error) {
    console.error('Database insert failed in createOrUpdateServicePartner:', error);
    throw new Error('Failed to save service partner.', { cause: error });
  }
}

export async function registerPendingServicePartner(input: {
  name: string;
  email: string;
  phone: string;
  cityArea: string;
  passcodeHash: string;
}): Promise<
  | {
      conflict: true;
      existingApprovalStatus: string;
      existingIsActive: boolean;
    }
  | {
      conflict: false;
      partner: {
        id: number;
        name: string;
        email: string;
        phone: string;
        cityArea: string;
        approvalStatus: string;
        isActive: boolean;
        createdAt: Date;
      };
    }
> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedPhone = input.phone.trim();

  try {
    const existing = await db
      .select({
        id: servicePartners.id,
        approvalStatus: servicePartners.approvalStatus,
        isActive: servicePartners.isActive,
      })
      .from(servicePartners)
      .where(
        or(
          eq(servicePartners.email, normalizedEmail),
          eq(servicePartners.phone, normalizedPhone),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      return {
        conflict: true,
        existingApprovalStatus: existing[0].approvalStatus,
        existingIsActive: existing[0].isActive,
      };
    }

    const inserted = await db
      .insert(servicePartners)
      .values({
        name: input.name.trim(),
        email: normalizedEmail,
        phone: normalizedPhone,
        cityArea: input.cityArea.trim(),
        passcodeHash: input.passcodeHash,
        approvalStatus: 'pending',
        isActive: false,
      })
      .returning({
        id: servicePartners.id,
        name: servicePartners.name,
        email: servicePartners.email,
        phone: servicePartners.phone,
        cityArea: servicePartners.cityArea,
        approvalStatus: servicePartners.approvalStatus,
        isActive: servicePartners.isActive,
        createdAt: servicePartners.createdAt,
      });

    return { conflict: false, partner: inserted[0] };
  } catch (error) {
    console.error('Database insert failed in registerPendingServicePartner:', error);
    throw new Error('Failed to register service partner.', { cause: error });
  }
}

export async function updateServicePartner(
  id: number,
  updates: {
    isActive?: boolean;
    passcodeHash?: string;
    approvalStatus?: 'pending' | 'approved' | 'rejected';
  },
) {
  try {
    const result = await db
      .update(servicePartners)
      .set(updates)
      .where(eq(servicePartners.id, id))
      .returning({
        id: servicePartners.id,
        name: servicePartners.name,
        email: servicePartners.email,
        phone: servicePartners.phone,
        cityArea: servicePartners.cityArea,
        approvalStatus: servicePartners.approvalStatus,
        isActive: servicePartners.isActive,
        createdAt: servicePartners.createdAt,
      });

    return result[0] || null;
  } catch (error) {
    console.error('Database update failed in updateServicePartner:', error);
    throw new Error('Failed to update partner.', { cause: error });
  }
}

export async function getPartnerById(id: number) {
  try {
    const rows = await db
      .select({
        id: servicePartners.id,
        name: servicePartners.name,
        email: servicePartners.email,
        phone: servicePartners.phone,
        cityArea: servicePartners.cityArea,
        approvalStatus: servicePartners.approvalStatus,
        isActive: servicePartners.isActive,
        createdAt: servicePartners.createdAt,
      })
      .from(servicePartners)
      .where(eq(servicePartners.id, id))
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed in getPartnerById:', error);
    throw new Error('Failed to fetch service partner.', { cause: error });
  }
}

export async function getPartnerByLoginIdentifier(identifier: string) {
  const trimmed = identifier.trim();
  const normalizedEmail = trimmed.toLowerCase();
  const digits = trimmed.replace(/\D/g, '');
  const normalizedPhone =
    digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;

  try {
    const rows = await db
      .select()
      .from(servicePartners)
      .where(
        normalizedPhone.length === 10
          ? or(
              eq(servicePartners.email, normalizedEmail),
              eq(servicePartners.phone, normalizedPhone),
            )
          : eq(servicePartners.email, normalizedEmail),
      )
      .limit(1);

    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed in getPartnerByLoginIdentifier:', error);
    throw new Error('Failed to look up service partner.', { cause: error });
  }
}

const ADMIN_PASSCODE_KEY = 'admin_passcode_hash';

export async function getAdminPasscodeHash(): Promise<string | null> {
  try {
    const rows = await db
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(eq(appSettings.key, ADMIN_PASSCODE_KEY))
      .limit(1);
    return rows[0]?.value ?? null;
  } catch (error) {
    console.error('Database query failed in getAdminPasscodeHash:', error);
    throw new Error('Failed to check admin setup status.', { cause: error });
  }
}

export async function claimAdminPasscodeHash(hash: string): Promise<boolean> {
  try {
    const inserted = await db
      .insert(appSettings)
      .values({
        key: ADMIN_PASSCODE_KEY,
        value: hash,
      })
      .onConflictDoNothing({ target: appSettings.key })
      .returning({ id: appSettings.id });

    return inserted.length > 0;
  } catch (error) {
    console.error('Database insert failed in claimAdminPasscodeHash:', error);
    throw new Error('Failed to save admin passcode.', { cause: error });
  }
}

export async function getVisitsByBookingIds(bookingIds: number[]) {
  if (bookingIds.length === 0) return [];
  try {
    const rows = await db
      .select({
        id: serviceVisits.id,
        bookingId: serviceVisits.bookingId,
        partnerId: serviceVisits.partnerId,
        partnerName: servicePartners.name,
        visitNumber: serviceVisits.visitNumber,
        beforePhotoDataUrl: serviceVisits.beforePhotoDataUrl,
        afterPhotoDataUrl: serviceVisits.afterPhotoDataUrl,
        checklistSummary: serviceVisits.checklistSummary,
        technicianNotes: serviceVisits.technicianNotes,
        completedAt: serviceVisits.completedAt,
      })
      .from(serviceVisits)
      .innerJoin(servicePartners, eq(serviceVisits.partnerId, servicePartners.id))
      .orderBy(desc(serviceVisits.completedAt));

    const idSet = new Set(bookingIds);
    return rows.filter((row) => idSet.has(row.bookingId));
  } catch (error) {
    console.error('Database query failed in getVisitsByBookingIds:', error);
    throw new Error('Failed to fetch service visits.', { cause: error });
  }
}
