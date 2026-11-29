import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import {
  adminUpdateBooking,
  createBooking,
  getAllBookingsForAdmin,
  getBookingsByUserUid,
  getJobsForPartner,
  partnerUpdateJobStatus,
  recordPartnerServiceVisit,
} from './src/db/bookings.ts';
import {
  claimAdminPasscodeHash,
  createOrUpdateServicePartner,
  getAdminPasscodeHash,
  getPartnerById,
  getPartnerByLoginIdentifier,
  listServicePartners,
  registerPendingServicePartner,
  updateServicePartner,
} from './src/db/partners.ts';
import { createCustomerReview, listCustomerReviews } from './src/db/reviews.ts';
import { PACKAGE_MAP, type PackageId } from './src/data/solarData.ts';
import {
  hashPasscode,
  signSessionToken,
  timingSafeEqualStrings,
  verifyPasscode,
} from './src/lib/passcodeAuth.ts';
import {
  type AuthRequest,
  requireAdmin,
  requireAuth,
  requirePartnerOrAdmin,
} from './src/middleware/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const UPI_VPA = process.env.UPI_VPA || 'smartsolarsolution@upi';
const UPI_MERCHANT_NAME = process.env.UPI_MERCHANT_NAME || 'Smart Solar Solution';

const IMAGE_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_IMAGE_DATA_URL_LENGTH = 1_500_000; // ~1.1 MB decoded

const VALID_PAYMENT_STATUSES = new Set([
  'pending_verification',
  'verified',
  'rejected',
]);

const VALID_SERVICE_STATUSES = new Set([
  'pending_assignment',
  'assigned',
  'en_route',
  'in_progress',
  'completed',
]);

const VALID_PARTNER_TRANSITIONS = new Set(['en_route', 'in_progress']);

function isValidImageDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 32 &&
    value.length <= MAX_IMAGE_DATA_URL_LENGTH &&
    IMAGE_DATA_URL_REGEX.test(value)
  );
}

function normalizeIndianMobile(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  const normalized =
    digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(normalized) ? normalized : null;
}

function generateBookingCode(): string {
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  const year = new Date().getFullYear();
  return `SSS-${year}-${randomPart}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/config', (_req, res) => {
    res.json({
      upiVpa: UPI_VPA,
      upiMerchantName: UPI_MERCHANT_NAME,
    });
  });

  // Public customer reviews routes
  const VALID_REVIEW_PACKAGES = new Set([
    'Basic Plan',
    'Premium Plan',
    'Advance Plan',
  ]);

  app.get('/api/reviews', async (_req, res) => {
    try {
      const reviews = await listCustomerReviews();
      return res.json({ reviews });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to load reviews.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/reviews', async (req, res) => {
    try {
      const body = req.body ?? {};
      const customerName =
        typeof body.customerName === 'string' ? body.customerName.trim() : '';
      const location =
        typeof body.location === 'string' ? body.location.trim() : '';
      const plantSizeKw = Number(body.plantSizeKw);
      const packageUsed =
        typeof body.packageUsed === 'string' ? body.packageUsed.trim() : '';
      const rating = Math.round(Number(body.rating));
      const outcomeMetric =
        typeof body.outcomeMetric === 'string' && body.outcomeMetric.trim()
          ? body.outcomeMetric.trim().slice(0, 80)
          : null;
      const quote = typeof body.quote === 'string' ? body.quote.trim() : '';

      if (customerName.length < 2 || customerName.length > 80) {
        return res
          .status(400)
          .json({ error: 'Please enter your name (2–80 characters).' });
      }
      if (location.length < 2 || location.length > 80) {
        return res
          .status(400)
          .json({ error: 'Please enter your city or area (2–80 characters).' });
      }
      if (!Number.isFinite(plantSizeKw) || plantSizeKw < 0.5 || plantSizeKw > 500) {
        return res.status(400).json({
          error: 'Plant capacity must be between 0.5 kW and 500 kW.',
        });
      }
      if (!VALID_REVIEW_PACKAGES.has(packageUsed)) {
        return res
          .status(400)
          .json({ error: 'Please select a valid solar maintenance plan.' });
      }
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res
          .status(400)
          .json({ error: 'Please select a rating between 1 and 5 stars.' });
      }
      if (quote.length < 10 || quote.length > 500) {
        return res.status(400).json({
          error: 'Please write your review (between 10 and 500 characters).',
        });
      }

      const saved = await createCustomerReview({
        customerName,
        location,
        plantSizeKw: Math.round(plantSizeKw * 10) / 10,
        packageUsed,
        rating,
        outcomeMetric,
        quote,
      });

      return res.status(201).json({ review: saved });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to save review.';
      return res.status(500).json({ error: message });
    }
  });

  // Passcode / PIN authentication routes (complementing Google Sign-In)
  app.get('/api/auth/admin-status', async (_req, res) => {
    try {
      const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
      const dbHash = envConfigured ? null : await getAdminPasscodeHash();
      return res.json({
        envConfigured,
        claimed: envConfigured || Boolean(dbHash),
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to check admin status.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/admin-setup', async (req, res) => {
    try {
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (envPasscode) {
        return res.status(403).json({
          error: 'Admin passcode is configured in environment settings.',
        });
      }

      const rawPasscode =
        typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (rawPasscode.length < 4 || rawPasscode.length > 64) {
        return res.status(400).json({
          error: 'Admin passcode must be between 4 and 64 characters.',
        });
      }

      const passcodeHash = hashPasscode(rawPasscode);
      const claimed = await claimAdminPasscodeHash(passcodeHash);
      if (!claimed) {
        return res.status(409).json({
          error: 'Admin passcode has already been set. Please sign in instead.',
        });
      }

      const adminEmail = (
        process.env.ADMIN_EMAIL || 'thefilmyaawaaz@gmail.com'
      )
        .trim()
        .toLowerCase();
      const token = signSessionToken({
        sub: 'admin-passcode',
        email: adminEmail,
        role: 'admin',
        partnerId: null,
        name: 'Smart Solar Admin',
      });

      return res.status(201).json({
        token,
        user: {
          uid: 'admin-passcode',
          email: adminEmail,
          displayName: 'Smart Solar Admin',
          role: 'admin',
          partnerProfile: null,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to configure passcode.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/admin-login', async (req, res) => {
    try {
      const rawPasscode =
        typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (!rawPasscode || rawPasscode.length > 64) {
        return res.status(400).json({ error: 'Enter your Admin passcode.' });
      }

      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      let isValid = false;

      if (envPasscode) {
        isValid = timingSafeEqualStrings(rawPasscode, envPasscode);
      } else {
        const dbHash = await getAdminPasscodeHash();
        if (!dbHash) {
          return res.status(409).json({
            error: 'Admin passcode is not set yet. Set your passcode first.',
          });
        }
        isValid = verifyPasscode(rawPasscode, dbHash);
      }

      if (!isValid) {
        return res.status(401).json({
          error: 'Incorrect Admin passcode. Please check and try again.',
        });
      }

      const adminEmail = (
        process.env.ADMIN_EMAIL || 'thefilmyaawaaz@gmail.com'
      )
        .trim()
        .toLowerCase();
      const token = signSessionToken({
        sub: 'admin-passcode',
        email: adminEmail,
        role: 'admin',
        partnerId: null,
        name: 'Smart Solar Admin',
      });

      return res.json({
        token,
        user: {
          uid: 'admin-passcode',
          email: adminEmail,
          displayName: 'Smart Solar Admin',
          role: 'admin',
          partnerProfile: null,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to verify Admin passcode.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/partner-login', async (req, res) => {
    try {
      const identifier =
        typeof req.body?.identifier === 'string'
          ? req.body.identifier.trim()
          : '';
      const rawPasscode =
        typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

      if (identifier.length < 3) {
        return res.status(400).json({
          error: 'Enter your registered 10-digit mobile number or email.',
        });
      }
      if (rawPasscode.length < 4 || rawPasscode.length > 64) {
        return res.status(400).json({
          error: 'Enter your 4+ character Service Partner PIN / passcode.',
        });
      }

      const partner = await getPartnerByLoginIdentifier(identifier);
      if (!partner) {
        return res.status(401).json({
          error:
            'No registered Service Partner found for that mobile number or email.',
        });
      }
      if (partner.approvalStatus === 'pending') {
        return res.status(403).json({
          error:
            'Your Partner ID registration is pending Admin approval. Once approved by Admin, your account will be active.',
        });
      }
      if (partner.approvalStatus === 'rejected') {
        return res.status(403).json({
          error:
            'Your Service Partner registration was declined by the Admin.',
        });
      }
      if (!partner.isActive) {
        return res.status(403).json({
          error:
            'Your Service Partner account is currently paused. Contact Admin.',
        });
      }
      if (!partner.passcodeHash) {
        return res.status(403).json({
          error:
            'PIN login is not set for this partner yet. Ask Admin to set a PIN under Service Partners, or sign in with Google.',
        });
      }
      if (!verifyPasscode(rawPasscode, partner.passcodeHash)) {
        return res.status(401).json({
          error: 'Incorrect Service Partner PIN / passcode.',
        });
      }

      const token = signSessionToken({
        sub: `partner-${partner.id}`,
        email: partner.email,
        role: 'partner',
        partnerId: partner.id,
        name: partner.name,
      });

      const partnerProfile = {
        id: partner.id,
        name: partner.name,
        email: partner.email,
        phone: partner.phone,
        cityArea: partner.cityArea,
        approvalStatus: partner.approvalStatus,
        isActive: partner.isActive,
        hasPasscode: true,
        createdAt: partner.createdAt,
      };

      return res.json({
        token,
        user: {
          uid: `partner-${partner.id}`,
          email: partner.email,
          displayName: partner.name,
          role: 'partner',
          partnerProfile,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to sign in partner.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/partner-register', async (req, res) => {
    try {
      const body = req.body ?? {};
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const phone = normalizeIndianMobile(body.phone);
      const cityArea =
        typeof body.cityArea === 'string' ? body.cityArea.trim() : '';
      const rawPasscode =
        typeof body.passcode === 'string' ? body.passcode.trim() : '';

      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ error: 'Enter your valid full name.' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res
          .status(400)
          .json({ error: 'Enter a valid email address.' });
      }
      if (!phone) {
        return res
          .status(400)
          .json({ error: 'Enter a valid 10-digit Indian mobile number.' });
      }
      if (cityArea.length < 2 || cityArea.length > 80) {
        return res
          .status(400)
          .json({ error: 'Enter your city or service area.' });
      }
      if (rawPasscode.length < 4 || rawPasscode.length > 64) {
        return res.status(400).json({
          error: 'Create a login PIN / passcode between 4 and 64 characters.',
        });
      }

      const result = await registerPendingServicePartner({
        name,
        email,
        phone,
        cityArea,
        passcodeHash: hashPasscode(rawPasscode),
      });

      if (result.conflict) {
        if (result.existingApprovalStatus === 'pending') {
          return res.status(409).json({
            error:
              'Your registration with this mobile number or email is already submitted and waiting for Admin approval.',
          });
        }
        return res.status(409).json({
          error:
            'A Service Partner ID already exists for this mobile number or email. Please sign in instead.',
        });
      }

      return res.status(201).json({
        message:
          'Registration submitted! Your Partner ID will become active after Admin approval.',
        partner: result.partner,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to submit partner registration.';
      return res.status(500).json({ error: message });
    }
  });

  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userRecord = req.userRecord;
      if (!userRecord) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      const partnerProfile = req.partnerId
        ? await getPartnerById(req.partnerId)
        : null;

      return res.json({
        uid: userRecord.uid,
        email: userRecord.email,
        displayName: userRecord.displayName,
        role: req.userRole,
        partnerProfile,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to load profile';
      return res.status(500).json({ error: message });
    }
  });

  // Customer bookings routes
  app.get('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      const userBookings = await getBookingsByUserUid(uid);
      return res.json({ bookings: userBookings });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to load bookings';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userRecord = req.userRecord;
      if (!userRecord) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const body = req.body ?? {};
      const packageId = body.packageId as PackageId;
      const pkg = PACKAGE_MAP[packageId];
      if (!pkg) {
        return res.status(400).json({ error: 'Invalid solar maintenance package selected.' });
      }

      const customerName =
        typeof body.customerName === 'string' ? body.customerName.trim() : '';
      if (customerName.length < 2 || customerName.length > 100) {
        return res.status(400).json({ error: 'Please enter a valid customer name.' });
      }

      const normalizedMobile = normalizeIndianMobile(body.mobileNumber);
      if (!normalizedMobile) {
        return res.status(400).json({
          error: 'Please enter a valid 10-digit Indian mobile number.',
        });
      }

      const plantCapacityKw = Number(body.plantCapacityKw);
      if (!Number.isFinite(plantCapacityKw) || plantCapacityKw < 1 || plantCapacityKw > 500) {
        return res.status(400).json({
          error: 'Plant capacity must be between 1 kW and 500 kW.',
        });
      }

      const inverterCapacityKw = Number(body.inverterCapacityKw);
      if (
        !Number.isFinite(inverterCapacityKw) ||
        inverterCapacityKw < 0.5 ||
        inverterCapacityKw > 500
      ) {
        return res.status(400).json({
          error: 'Inverter capacity must be between 0.5 kW and 500 kW.',
        });
      }

      const panelCount = Math.round(Number(body.panelCount));
      if (!Number.isFinite(panelCount) || panelCount < 1 || panelCount > 2000) {
        return res.status(400).json({
          error: 'Number of solar panels must be between 1 and 2000.',
        });
      }

      const address = typeof body.address === 'string' ? body.address.trim() : '';
      if (address.length < 8 || address.length > 500) {
        return res.status(400).json({
          error: 'Please enter a complete rooftop installation address.',
        });
      }

      const latitude = Number(body.latitude);
      const longitude = Number(body.longitude);
      if (
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90 ||
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        return res.status(400).json({
          error: 'Please fetch a valid GPS location before submitting.',
        });
      }

      const gpsAccuracyMeters =
        body.gpsAccuracyMeters !== null && body.gpsAccuracyMeters !== undefined
          ? Number(body.gpsAccuracyMeters)
          : null;

      if (!isValidImageDataUrl(body.plantPhotoDataUrl)) {
        return res.status(400).json({
          error: 'Please upload a valid solar plant photo (JPEG, PNG, or WebP).',
        });
      }
      if (!isValidImageDataUrl(body.houseFrontPhotoDataUrl)) {
        return res.status(400).json({
          error: 'Please upload a valid house front photo (JPEG, PNG, or WebP).',
        });
      }
      if (!isValidImageDataUrl(body.paymentScreenshotDataUrl)) {
        return res.status(400).json({
          error: 'Please upload a valid UPI payment screenshot (JPEG, PNG, or WebP).',
        });
      }

      const utrNumber =
        typeof body.utrNumber === 'string'
          ? body.utrNumber.trim().toUpperCase()
          : '';
      if (!/^[A-Z0-9]{10,24}$/.test(utrNumber)) {
        return res.status(400).json({
          error: 'Please enter a valid 10–24 character UPI UTR / reference number.',
        });
      }

      const totalAmountInr = Math.round(plantCapacityKw * pkg.ratePerKw);
      const bookingCode = generateBookingCode();

      const saved = await createBooking({
        bookingCode,
        userId: userRecord.id,
        packageId: pkg.id,
        packageName: pkg.name,
        ratePerKw: pkg.ratePerKw,
        cleaningsPerYear: pkg.cleaningsPerYear,
        customerName,
        mobileNumber: normalizedMobile,
        plantCapacityKw,
        inverterCapacityKw,
        panelCount,
        totalAmountInr,
        address,
        latitude,
        longitude,
        gpsAccuracyMeters:
          gpsAccuracyMeters !== null && Number.isFinite(gpsAccuracyMeters)
            ? gpsAccuracyMeters
            : null,
        plantPhotoDataUrl: body.plantPhotoDataUrl,
        houseFrontPhotoDataUrl: body.houseFrontPhotoDataUrl,
        paymentScreenshotDataUrl: body.paymentScreenshotDataUrl,
        utrNumber,
      });

      return res.status(201).json({ booking: saved });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to complete booking.';
      return res.status(500).json({ error: message });
    }
  });

  // Admin Panel routes
  app.get(
    '/api/admin/bookings',
    requireAuth,
    requireAdmin,
    async (_req: AuthRequest, res) => {
      try {
        const [allBookings, partners] = await Promise.all([
          getAllBookingsForAdmin(),
          listServicePartners(),
        ]);
        return res.json({ bookings: allBookings, partners });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to load admin data.';
        return res.status(500).json({ error: message });
      }
    },
  );

  app.patch(
    '/api/admin/bookings/:id',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res) => {
      try {
        const bookingId = Number(req.params.id);
        if (!Number.isInteger(bookingId) || bookingId <= 0) {
          return res.status(400).json({ error: 'Invalid booking ID.' });
        }

        const body = req.body ?? {};
        const updates: {
          paymentStatus?: string;
          serviceStatus?: string;
          assignedPartnerId?: number | null;
          scheduledDate?: string | null;
          adminNotes?: string | null;
        } = {};

        if (body.paymentStatus !== undefined) {
          if (
            typeof body.paymentStatus !== 'string' ||
            !VALID_PAYMENT_STATUSES.has(body.paymentStatus)
          ) {
            return res.status(400).json({ error: 'Invalid payment status.' });
          }
          updates.paymentStatus = body.paymentStatus;
        }

        if (body.assignedPartnerId !== undefined) {
          if (body.assignedPartnerId === null || body.assignedPartnerId === '') {
            updates.assignedPartnerId = null;
            if (!body.serviceStatus) {
              updates.serviceStatus = 'pending_assignment';
            }
          } else {
            const partnerId = Number(body.assignedPartnerId);
            if (!Number.isInteger(partnerId) || partnerId <= 0) {
              return res.status(400).json({ error: 'Invalid partner ID.' });
            }
            const partner = await getPartnerById(partnerId);
            if (!partner) {
              return res.status(404).json({ error: 'Service partner not found.' });
            }
            updates.assignedPartnerId = partnerId;
            if (!body.serviceStatus) {
              updates.serviceStatus = 'assigned';
            }
          }
        }

        if (body.serviceStatus !== undefined) {
          if (
            typeof body.serviceStatus !== 'string' ||
            !VALID_SERVICE_STATUSES.has(body.serviceStatus)
          ) {
            return res.status(400).json({ error: 'Invalid service status.' });
          }
          updates.serviceStatus = body.serviceStatus;
        }

        if (body.scheduledDate !== undefined) {
          if (body.scheduledDate === null || body.scheduledDate === '') {
            updates.scheduledDate = null;
          } else if (
            typeof body.scheduledDate === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(body.scheduledDate)
          ) {
            updates.scheduledDate = body.scheduledDate;
          } else {
            return res
              .status(400)
              .json({ error: 'Scheduled date must be YYYY-MM-DD.' });
          }
        }

        if (body.adminNotes !== undefined) {
          updates.adminNotes =
            typeof body.adminNotes === 'string'
              ? body.adminNotes.trim().slice(0, 500) || null
              : null;
        }

        const updated = await adminUpdateBooking(bookingId, updates);
        if (!updated) {
          return res.status(404).json({ error: 'Booking not found.' });
        }
        return res.json({ booking: updated });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to update booking.';
        return res.status(500).json({ error: message });
      }
    },
  );

  app.get(
    '/api/admin/partners',
    requireAuth,
    requireAdmin,
    async (_req: AuthRequest, res) => {
      try {
        const partners = await listServicePartners();
        return res.json({ partners });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to load partners.';
        return res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/admin/partners',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res) => {
      try {
        const body = req.body ?? {};
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const email =
          typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const phone = normalizeIndianMobile(body.phone);
        const cityArea =
          typeof body.cityArea === 'string' ? body.cityArea.trim() : '';

        if (name.length < 2 || name.length > 80) {
          return res.status(400).json({ error: 'Enter a valid partner name.' });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return res.status(400).json({ error: 'Enter a valid Google email.' });
        }
        if (!phone) {
          return res
            .status(400)
            .json({ error: 'Enter a valid 10-digit Indian mobile number.' });
        }
        if (cityArea.length < 2 || cityArea.length > 80) {
          return res
            .status(400)
            .json({ error: 'Enter a valid city or service zone.' });
        }

        const rawPasscode =
          typeof body.passcode === 'string' ? body.passcode.trim() : '';
        if (rawPasscode && (rawPasscode.length < 4 || rawPasscode.length > 64)) {
          return res.status(400).json({
            error: 'Partner login PIN / passcode must be 4–64 characters.',
          });
        }

        const partner = await createOrUpdateServicePartner({
          name,
          email,
          phone,
          cityArea,
          passcodeHash: rawPasscode ? hashPasscode(rawPasscode) : undefined,
        });
        return res.status(201).json({ partner });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to save partner.';
        return res.status(500).json({ error: message });
      }
    },
  );

  app.patch(
    '/api/admin/partners/:id',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res) => {
      try {
        const partnerId = Number(req.params.id);
        if (!Number.isInteger(partnerId) || partnerId <= 0) {
          return res.status(400).json({ error: 'Invalid partner ID.' });
        }

        const updates: {
          isActive?: boolean;
          passcodeHash?: string;
          approvalStatus?: 'pending' | 'approved' | 'rejected';
        } = {};
        if (req.body?.approvalStatus !== undefined) {
          const status = req.body.approvalStatus;
          if (status !== 'approved' && status !== 'rejected' && status !== 'pending') {
            return res.status(400).json({ error: 'Invalid approval status.' });
          }
          updates.approvalStatus = status;
          if (status === 'approved' && req.body?.isActive === undefined) {
            updates.isActive = true;
          }
          if (status === 'rejected') {
            updates.isActive = false;
          }
        }
        if (req.body?.isActive !== undefined) {
          updates.isActive = Boolean(req.body.isActive);
          if (updates.isActive && updates.approvalStatus === undefined) {
            updates.approvalStatus = 'approved';
          }
        }
        if (req.body?.passcode !== undefined) {
          const rawPasscode =
            typeof req.body.passcode === 'string'
              ? req.body.passcode.trim()
              : '';
          if (rawPasscode.length < 4 || rawPasscode.length > 64) {
            return res.status(400).json({
              error: 'Partner login PIN / passcode must be 4–64 characters.',
            });
          }
          updates.passcodeHash = hashPasscode(rawPasscode);
        }

        if (
          updates.isActive === undefined &&
          updates.passcodeHash === undefined &&
          updates.approvalStatus === undefined
        ) {
          return res
            .status(400)
            .json({ error: 'No partner updates provided.' });
        }

        const partner = await updateServicePartner(partnerId, updates);
        if (!partner) {
          return res.status(404).json({ error: 'Service partner not found.' });
        }
        return res.json({ partner });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to update partner.';
        return res.status(500).json({ error: message });
      }
    },
  );

  // Service Partner App routes
  app.get(
    '/api/partner/jobs',
    requireAuth,
    requirePartnerOrAdmin,
    async (req: AuthRequest, res) => {
      try {
        if (req.userRole === 'partner') {
          if (!req.partnerId) {
            return res
              .status(403)
              .json({ error: 'Active service partner profile not found.' });
          }
          const jobs = await getJobsForPartner(req.partnerId);
          return res.json({ jobs, partners: [] });
        }

        // Admin supervising or testing partner view
        const queryPartnerId = req.query.partnerId
          ? Number(req.query.partnerId)
          : undefined;
        const [jobs, partners] = await Promise.all([
          getJobsForPartner(
            queryPartnerId && Number.isInteger(queryPartnerId)
              ? queryPartnerId
              : undefined,
          ),
          listServicePartners(),
        ]);
        return res.json({ jobs, partners });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to load partner jobs.';
        return res.status(500).json({ error: message });
      }
    },
  );

  app.patch(
    '/api/partner/jobs/:id/status',
    requireAuth,
    requirePartnerOrAdmin,
    async (req: AuthRequest, res) => {
      try {
        const bookingId = Number(req.params.id);
        if (!Number.isInteger(bookingId) || bookingId <= 0) {
          return res.status(400).json({ error: 'Invalid job ID.' });
        }

        const status = req.body?.status;
        if (typeof status !== 'string' || !VALID_PARTNER_TRANSITIONS.has(status)) {
          return res.status(400).json({ error: 'Invalid status transition.' });
        }

        const requiredPartnerId =
          req.userRole === 'partner' ? (req.partnerId ?? -1) : undefined;
        const updated = await partnerUpdateJobStatus(
          bookingId,
          status,
          requiredPartnerId,
        );
        if (!updated) {
          return res
            .status(404)
            .json({ error: 'Assigned service job not found.' });
        }
        return res.json({ job: updated });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to update job status.';
        return res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/partner/jobs/:id/visits',
    requireAuth,
    requirePartnerOrAdmin,
    async (req: AuthRequest, res) => {
      try {
        const bookingId = Number(req.params.id);
        if (!Number.isInteger(bookingId) || bookingId <= 0) {
          return res.status(400).json({ error: 'Invalid job ID.' });
        }

        const body = req.body ?? {};
        if (!isValidImageDataUrl(body.beforePhotoDataUrl)) {
          return res.status(400).json({
            error: 'Please capture/upload a Before Cleaning rooftop photo.',
          });
        }
        if (!isValidImageDataUrl(body.afterPhotoDataUrl)) {
          return res.status(400).json({
            error: 'Please capture/upload an After Cleaning rooftop photo.',
          });
        }

        const checklistSummary =
          typeof body.checklistSummary === 'string'
            ? body.checklistSummary.trim()
            : '';
        if (checklistSummary.length < 4 || checklistSummary.length > 500) {
          return res.status(400).json({
            error: 'Please complete at least one maintenance checklist item.',
          });
        }

        const technicianNotes =
          typeof body.technicianNotes === 'string'
            ? body.technicianNotes.trim().slice(0, 500) || null
            : null;

        // Determine partnerId strictly from authenticated partner or assigned job (for admin supervision)
        let effectivePartnerId = req.partnerId ?? null;
        if (req.userRole === 'partner') {
          if (!effectivePartnerId) {
            return res.status(403).json({ error: 'Partner profile missing.' });
          }
          const assignedJobs = await getJobsForPartner(effectivePartnerId);
          if (!assignedJobs.some((j) => j.id === bookingId)) {
            return res
              .status(403)
              .json({ error: 'You are not assigned to this booking.' });
          }
        } else {
          const allJobs = await getJobsForPartner(undefined);
          const targetJob = allJobs.find((j) => j.id === bookingId);
          if (!targetJob) {
            return res.status(404).json({ error: 'Booking not found.' });
          }
          if (!targetJob.assignedPartnerId) {
            return res.status(400).json({
              error: 'Assign a Service Partner in the Admin Panel before logging a visit.',
            });
          }
          effectivePartnerId = targetJob.assignedPartnerId;
        }

        const visit = await recordPartnerServiceVisit({
          bookingId,
          partnerId: effectivePartnerId,
          beforePhotoDataUrl: body.beforePhotoDataUrl,
          afterPhotoDataUrl: body.afterPhotoDataUrl,
          checklistSummary,
          technicianNotes,
        });

        if (!visit) {
          return res.status(404).json({ error: 'Booking not found.' });
        }

        return res.status(201).json({ visit });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to record service visit.';
        return res.status(500).json({ error: message });
      }
    },
  );

  function applyRouteManifest(html: string, urlPath: string): string {
    if (urlPath.startsWith('/partner')) {
      let updated = html
        .replace(
          /<title>.*?<\/title>/i,
          '<title>Smart Solar Partner — Field Technician App</title>',
        )
        .replace(
          /<meta\s+name="apple-mobile-web-app-title"\s+content="[^"]*"\s*\/?>/i,
          '<meta name="apple-mobile-web-app-title" content="SolarPartner" />',
        )
        .replace(
          /<meta\s+name="theme-color"\s+content="[^"]*"\s*\/?>/i,
          '<meta name="theme-color" content="#b45309" />',
        )
        .replace(
          /<link\s+rel="apple-touch-icon"\s+href="[^"]*"\s*\/?>/i,
          '<link rel="apple-touch-icon" href="/partner-apple-touch-icon.png" />',
        )
        .replace(
          /<link\s+rel="icon"[^>]*\/?>/i,
          '<link rel="icon" type="image/svg+xml" href="/partner-icon.svg" />',
        );

      const partnerManifestTag =
        '<link rel="manifest" href="/partner-manifest.webmanifest" crossorigin="use-credentials" />';
      if (/<link\s+[^>]*rel="manifest"[^>]*>/i.test(updated)) {
        updated = updated.replace(
          /<link\s+[^>]*rel="manifest"[^>]*>/i,
          partnerManifestTag,
        );
      } else {
        updated = updated.replace('</head>', `  ${partnerManifestTag}\n  </head>`);
      }
      return updated;
    }

    if (urlPath.startsWith('/admin')) {
      let updated = html
        .replace(
          /<title>.*?<\/title>/i,
          '<title>Smart Solar Admin — Operations Console</title>',
        )
        .replace(
          /<meta\s+name="apple-mobile-web-app-title"\s+content="[^"]*"\s*\/?>/i,
          '<meta name="apple-mobile-web-app-title" content="Solar Admin" />',
        )
        .replace(
          /<link\s+rel="apple-touch-icon"\s+href="[^"]*"\s*\/?>/i,
          '<link rel="apple-touch-icon" href="/admin-apple-touch-icon.png" />',
        )
        .replace(
          /<link\s+rel="icon"[^>]*\/?>/i,
          '<link rel="icon" type="image/svg+xml" href="/admin-icon.svg" />',
        );

      const adminManifestTag =
        '<link rel="manifest" href="/admin-manifest.webmanifest" crossorigin="use-credentials" />';
      if (/<link\s+[^>]*rel="manifest"[^>]*>/i.test(updated)) {
        updated = updated.replace(
          /<link\s+[^>]*rel="manifest"[^>]*>/i,
          adminManifestTag,
        );
      } else {
        updated = updated.replace('</head>', `  ${adminManifestTag}\n  </head>`);
      }
      return updated;
    }

    return html;
  }

  const fs = await import('node:fs/promises');
  const isProd = process.env.NODE_ENV === 'production';

  app.get(['/partner-manifest.webmanifest', '/admin-manifest.webmanifest'], async (req, res, next) => {
    try {
      const fileName = req.path.replace(/^\//, '');
      const filePath = isProd
        ? path.resolve(__dirname, 'dist', fileName)
        : path.resolve(__dirname, 'public', fileName);
      const json = await fs.readFile(filePath, 'utf-8');
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      return res.send(json);
    } catch {
      return next();
    }
  });

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', async (req, res) => {
      const template = await fs.readFile(path.join(distDir, 'index.html'), 'utf-8');
      const html = applyRouteManifest(template, req.path);
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.get(['/partner', '/partner/*', '/admin', '/admin/*'], async (req, res, next) => {
      if (!req.headers.accept?.includes('text/html')) {
        return next();
      }
      try {
        const rawHtml = await fs.readFile(path.resolve(__dirname, 'index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const html = applyRouteManifest(transformed, req.path);
        return res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
      } catch (err) {
        return next(err);
      }
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Solar Solution server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
