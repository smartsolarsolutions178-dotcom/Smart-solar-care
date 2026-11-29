import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').default('customer').notNull(), // 'customer' | 'partner' | 'admin'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appSettings = pgTable('app_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const servicePartners = pgTable('service_partners', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull(),
  cityArea: text('city_area').notNull(),
  passcodeHash: text('passcode_hash'),
  approvalStatus: text('approval_status').default('approved').notNull(), // 'pending' | 'approved' | 'rejected'
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  bookingCode: text('booking_code').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  packageId: text('package_id').notNull(),
  packageName: text('package_name').notNull(),
  ratePerKw: integer('rate_per_kw').notNull(),
  cleaningsPerYear: integer('cleanings_per_year').notNull(),
  customerName: text('customer_name').notNull(),
  mobileNumber: text('mobile_number').notNull(),
  plantCapacityKw: doublePrecision('plant_capacity_kw').notNull(),
  inverterCapacityKw: doublePrecision('inverter_capacity_kw').notNull(),
  panelCount: integer('panel_count').notNull(),
  totalAmountInr: integer('total_amount_inr').notNull(),
  address: text('address').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  gpsAccuracyMeters: doublePrecision('gps_accuracy_meters'),
  plantPhotoDataUrl: text('plant_photo_data_url').notNull(),
  houseFrontPhotoDataUrl: text('house_front_photo_data_url').notNull(),
  paymentScreenshotDataUrl: text('payment_screenshot_data_url').notNull(),
  utrNumber: text('utr_number').notNull(),
  paymentStatus: text('payment_status').default('pending_verification').notNull(),
  serviceStatus: text('service_status').default('pending_assignment').notNull(),
  assignedPartnerId: integer('assigned_partner_id').references(
    () => servicePartners.id,
  ),
  scheduledDate: text('scheduled_date'),
  adminNotes: text('admin_notes'),
  visitsCompleted: integer('visits_completed').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const serviceVisits = pgTable('service_visits', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .references(() => bookings.id)
    .notNull(),
  partnerId: integer('partner_id')
    .references(() => servicePartners.id)
    .notNull(),
  visitNumber: integer('visit_number').notNull(),
  beforePhotoDataUrl: text('before_photo_data_url').notNull(),
  afterPhotoDataUrl: text('after_photo_data_url').notNull(),
  checklistSummary: text('checklist_summary').notNull(),
  technicianNotes: text('technician_notes'),
  completedAt: timestamp('completed_at').defaultNow().notNull(),
});

export const customerReviews = pgTable('customer_reviews', {
  id: serial('id').primaryKey(),
  customerName: text('customer_name').notNull(),
  location: text('location').notNull(),
  plantSizeKw: doublePrecision('plant_size_kw').notNull(),
  packageUsed: text('package_used').notNull(),
  rating: doublePrecision('rating').notNull(),
  outcomeMetric: text('outcome_metric'),
  quote: text('quote').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  bookings: many(bookings),
}));

export const servicePartnersRelations = relations(servicePartners, ({ many }) => ({
  bookings: many(bookings),
  visits: many(serviceVisits),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  user: one(users, {
    fields: [bookings.userId],
    references: [users.id],
  }),
  assignedPartner: one(servicePartners, {
    fields: [bookings.assignedPartnerId],
    references: [servicePartners.id],
  }),
  visits: many(serviceVisits),
}));

export const serviceVisitsRelations = relations(serviceVisits, ({ one }) => ({
  booking: one(bookings, {
    fields: [serviceVisits.bookingId],
    references: [bookings.id],
  }),
  partner: one(servicePartners, {
    fields: [serviceVisits.partnerId],
    references: [servicePartners.id],
  }),
}));
