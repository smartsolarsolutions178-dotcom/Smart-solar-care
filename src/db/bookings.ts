import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { bookings, servicePartners, serviceVisits, users } from './schema.ts';
import { getVisitsByBookingIds } from './partners.ts';

export interface CreateBookingInput {
  bookingCode: string;
  userId: number;
  packageId: string;
  packageName: string;
  ratePerKw: number;
  cleaningsPerYear: number;
  customerName: string;
  mobileNumber: string;
  plantCapacityKw: number;
  inverterCapacityKw: number;
  panelCount: number;
  totalAmountInr: number;
  address: string;
  latitude: number;
  longitude: number;
  gpsAccuracyMeters: number | null;
  plantPhotoDataUrl: string;
  houseFrontPhotoDataUrl: string;
  paymentScreenshotDataUrl: string;
  utrNumber: string;
}

export async function createBooking(input: CreateBookingInput) {
  try {
    const result = await db
      .insert(bookings)
      .values({
        bookingCode: input.bookingCode,
        userId: input.userId,
        packageId: input.packageId,
        packageName: input.packageName,
        ratePerKw: input.ratePerKw,
        cleaningsPerYear: input.cleaningsPerYear,
        customerName: input.customerName,
        mobileNumber: input.mobileNumber,
        plantCapacityKw: input.plantCapacityKw,
        inverterCapacityKw: input.inverterCapacityKw,
        panelCount: input.panelCount,
        totalAmountInr: input.totalAmountInr,
        address: input.address,
        latitude: input.latitude,
        longitude: input.longitude,
        gpsAccuracyMeters: input.gpsAccuracyMeters,
        plantPhotoDataUrl: input.plantPhotoDataUrl,
        houseFrontPhotoDataUrl: input.houseFrontPhotoDataUrl,
        paymentScreenshotDataUrl: input.paymentScreenshotDataUrl,
        utrNumber: input.utrNumber,
        paymentStatus: 'pending_verification',
        serviceStatus: 'pending_assignment',
        visitsCompleted: 0,
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database insert failed in createBooking:', error);
    throw new Error('Could not save your booking right now. Please try again.', {
      cause: error,
    });
  }
}

async function attachPartnerAndVisits<
  T extends { id: number; assignedPartnerId: number | null },
>(rows: T[]) {
  const partners = await db.select().from(servicePartners);
  const partnerMap = new Map(partners.map((p) => [p.id, p]));
  const visits = await getVisitsByBookingIds(rows.map((r) => r.id));

  return rows.map((row) => {
    const partner =
      row.assignedPartnerId !== null
        ? partnerMap.get(row.assignedPartnerId) || null
        : null;
    const rowVisits = visits.filter((v) => v.bookingId === row.id);
    return {
      ...row,
      assignedPartnerName: partner?.name ?? null,
      assignedPartnerPhone: partner?.phone ?? null,
      assignedPartnerCity: partner?.cityArea ?? null,
      visits: rowVisits,
    };
  });
}

export async function getBookingsByUserUid(uid: string) {
  try {
    const rows = await db
      .select({
        id: bookings.id,
        bookingCode: bookings.bookingCode,
        packageId: bookings.packageId,
        packageName: bookings.packageName,
        ratePerKw: bookings.ratePerKw,
        cleaningsPerYear: bookings.cleaningsPerYear,
        customerName: bookings.customerName,
        mobileNumber: bookings.mobileNumber,
        plantCapacityKw: bookings.plantCapacityKw,
        inverterCapacityKw: bookings.inverterCapacityKw,
        panelCount: bookings.panelCount,
        totalAmountInr: bookings.totalAmountInr,
        address: bookings.address,
        latitude: bookings.latitude,
        longitude: bookings.longitude,
        gpsAccuracyMeters: bookings.gpsAccuracyMeters,
        plantPhotoDataUrl: bookings.plantPhotoDataUrl,
        houseFrontPhotoDataUrl: bookings.houseFrontPhotoDataUrl,
        paymentScreenshotDataUrl: bookings.paymentScreenshotDataUrl,
        utrNumber: bookings.utrNumber,
        paymentStatus: bookings.paymentStatus,
        serviceStatus: bookings.serviceStatus,
        assignedPartnerId: bookings.assignedPartnerId,
        scheduledDate: bookings.scheduledDate,
        adminNotes: bookings.adminNotes,
        visitsCompleted: bookings.visitsCompleted,
        createdAt: bookings.createdAt,
      })
      .from(bookings)
      .innerJoin(users, eq(bookings.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(bookings.createdAt));

    return await attachPartnerAndVisits(rows);
  } catch (error) {
    console.error('Database query failed in getBookingsByUserUid:', error);
    throw new Error('Failed to load your bookings. Please try again.', {
      cause: error,
    });
  }
}

export async function getAllBookingsForAdmin() {
  try {
    const rows = await db
      .select({
        id: bookings.id,
        bookingCode: bookings.bookingCode,
        packageId: bookings.packageId,
        packageName: bookings.packageName,
        ratePerKw: bookings.ratePerKw,
        cleaningsPerYear: bookings.cleaningsPerYear,
        customerName: bookings.customerName,
        mobileNumber: bookings.mobileNumber,
        plantCapacityKw: bookings.plantCapacityKw,
        inverterCapacityKw: bookings.inverterCapacityKw,
        panelCount: bookings.panelCount,
        totalAmountInr: bookings.totalAmountInr,
        address: bookings.address,
        latitude: bookings.latitude,
        longitude: bookings.longitude,
        gpsAccuracyMeters: bookings.gpsAccuracyMeters,
        plantPhotoDataUrl: bookings.plantPhotoDataUrl,
        houseFrontPhotoDataUrl: bookings.houseFrontPhotoDataUrl,
        paymentScreenshotDataUrl: bookings.paymentScreenshotDataUrl,
        utrNumber: bookings.utrNumber,
        paymentStatus: bookings.paymentStatus,
        serviceStatus: bookings.serviceStatus,
        assignedPartnerId: bookings.assignedPartnerId,
        scheduledDate: bookings.scheduledDate,
        adminNotes: bookings.adminNotes,
        visitsCompleted: bookings.visitsCompleted,
        createdAt: bookings.createdAt,
        customerEmail: users.email,
      })
      .from(bookings)
      .innerJoin(users, eq(bookings.userId, users.id))
      .orderBy(desc(bookings.createdAt));

    return await attachPartnerAndVisits(rows);
  } catch (error) {
    console.error('Database query failed in getAllBookingsForAdmin:', error);
    throw new Error('Failed to load admin bookings.', { cause: error });
  }
}

export async function adminUpdateBooking(
  bookingId: number,
  updates: {
    paymentStatus?: string;
    serviceStatus?: string;
    assignedPartnerId?: number | null;
    scheduledDate?: string | null;
    adminNotes?: string | null;
  },
) {
  try {
    const result = await db
      .update(bookings)
      .set(updates)
      .where(eq(bookings.id, bookingId))
      .returning();

    return result[0] || null;
  } catch (error) {
    console.error('Database update failed in adminUpdateBooking:', error);
    throw new Error('Failed to update booking details.', { cause: error });
  }
}

export async function getJobsForPartner(partnerId?: number) {
  try {
    const baseQuery = db
      .select({
        id: bookings.id,
        bookingCode: bookings.bookingCode,
        packageId: bookings.packageId,
        packageName: bookings.packageName,
        ratePerKw: bookings.ratePerKw,
        cleaningsPerYear: bookings.cleaningsPerYear,
        customerName: bookings.customerName,
        mobileNumber: bookings.mobileNumber,
        plantCapacityKw: bookings.plantCapacityKw,
        inverterCapacityKw: bookings.inverterCapacityKw,
        panelCount: bookings.panelCount,
        totalAmountInr: bookings.totalAmountInr,
        address: bookings.address,
        latitude: bookings.latitude,
        longitude: bookings.longitude,
        gpsAccuracyMeters: bookings.gpsAccuracyMeters,
        plantPhotoDataUrl: bookings.plantPhotoDataUrl,
        houseFrontPhotoDataUrl: bookings.houseFrontPhotoDataUrl,
        paymentStatus: bookings.paymentStatus,
        serviceStatus: bookings.serviceStatus,
        assignedPartnerId: bookings.assignedPartnerId,
        scheduledDate: bookings.scheduledDate,
        adminNotes: bookings.adminNotes,
        visitsCompleted: bookings.visitsCompleted,
        createdAt: bookings.createdAt,
      })
      .from(bookings);

    const rows =
      partnerId !== undefined
        ? await baseQuery
            .where(eq(bookings.assignedPartnerId, partnerId))
            .orderBy(desc(bookings.createdAt))
        : await baseQuery.orderBy(desc(bookings.createdAt));

    return await attachPartnerAndVisits(rows);
  } catch (error) {
    console.error('Database query failed in getJobsForPartner:', error);
    throw new Error('Failed to load assigned service jobs.', { cause: error });
  }
}

export async function partnerUpdateJobStatus(
  bookingId: number,
  newStatus: string,
  requiredPartnerId?: number,
) {
  try {
    const whereClause =
      requiredPartnerId !== undefined
        ? and(
            eq(bookings.id, bookingId),
            eq(bookings.assignedPartnerId, requiredPartnerId),
          )
        : eq(bookings.id, bookingId);

    const result = await db
      .update(bookings)
      .set({ serviceStatus: newStatus })
      .where(whereClause)
      .returning();

    return result[0] || null;
  } catch (error) {
    console.error('Database update failed in partnerUpdateJobStatus:', error);
    throw new Error('Failed to update job status.', { cause: error });
  }
}

export async function recordPartnerServiceVisit(input: {
  bookingId: number;
  partnerId: number;
  beforePhotoDataUrl: string;
  afterPhotoDataUrl: string;
  checklistSummary: string;
  technicianNotes: string | null;
}) {
  try {
    const existing = await db
      .select({
        id: bookings.id,
        visitsCompleted: bookings.visitsCompleted,
        assignedPartnerId: bookings.assignedPartnerId,
      })
      .from(bookings)
      .where(eq(bookings.id, input.bookingId))
      .limit(1);

    if (existing.length === 0) {
      return null;
    }

    const nextVisitNumber = existing[0].visitsCompleted + 1;

    const visitResult = await db
      .insert(serviceVisits)
      .values({
        bookingId: input.bookingId,
        partnerId: input.partnerId,
        visitNumber: nextVisitNumber,
        beforePhotoDataUrl: input.beforePhotoDataUrl,
        afterPhotoDataUrl: input.afterPhotoDataUrl,
        checklistSummary: input.checklistSummary,
        technicianNotes: input.technicianNotes,
      })
      .returning();

    await db
      .update(bookings)
      .set({
        visitsCompleted: nextVisitNumber,
        serviceStatus: 'completed',
      })
      .where(eq(bookings.id, input.bookingId));

    return visitResult[0];
  } catch (error) {
    console.error('Database insert failed in recordPartnerServiceVisit:', error);
    throw new Error('Failed to log completed service visit.', { cause: error });
  }
}
