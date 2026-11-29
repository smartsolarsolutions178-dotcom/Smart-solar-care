import { useEffect, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Loader2,
  LogOut,
  MapPin,
  Phone,
  Plus,
} from 'lucide-react';
import {
  formatInr,
  formatPaymentStatus,
  formatServiceStatus,
} from '../data/solarData.ts';
import { auth, signInWithGoogleResilient } from '../lib/firebase.ts';
import type { SavedBookingRecord } from './BookingFlowModal.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface MyBookingsViewProps {
  currentUser: User | null;
  authReady: boolean;
  refreshTrigger: number;
  onBackHome: () => void;
  onBookNew: () => void;
}

export function MyBookingsView({
  currentUser,
  authReady,
  refreshTrigger,
  onBackHome,
  onBookNew,
}: MyBookingsViewProps) {
  const [bookings, setBookings] = useState<SavedBookingRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const loadBookings = async (user: User) => {
    setLoading(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/bookings', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Could not load your bookings.');
      }
      setBookings(payload.bookings || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to fetch saved bookings.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadBookings(currentUser);
    } else {
      setBookings([]);
    }
  }, [currentUser, refreshTrigger]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setError('');
    try {
      await signInWithGoogleResilient();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 min-h-[70vh]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-2 min-h-[36px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Packages</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            My Solar Service Bookings
          </h1>
        </div>

        {currentUser && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs sm:text-sm text-slate-600">
              Signed in as <strong className="text-slate-900">{currentUser.email}</strong>
            </span>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </div>

      {!authReady || loading ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-600">
          <Loader2 className="w-6 h-6 animate-spin mb-2" aria-hidden="true" />
          <p className="text-sm font-medium">Loading your bookings...</p>
        </div>
      ) : !currentUser ? (
        <div className="mt-8 bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-lg mx-auto">
          <h2 className="text-lg font-bold text-slate-900">
            Sign in to View Your Bookings
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with the Google account you used during booking to see your
            assigned technician, scheduled visit dates, and service visit photos.
          </p>
          {error && (
            <p className="mt-3 text-xs font-medium text-red-600">{error}</p>
          )}
          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="mt-5 min-h-[48px] px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2"
          >
            {signingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Continue with Google</span>
            )}
          </button>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="mt-8 bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-700"
        >
          {error}
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-8 bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-lg mx-auto">
          <h2 className="text-lg font-bold text-slate-900">
            No Solar Bookings Yet
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Select a Basic, Premium, or Advance cleaning package to schedule
            your first rooftop maintenance visit.
          </p>
          <button
            type="button"
            onClick={onBookNew}
            className="mt-5 min-h-[48px] px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Book a Maintenance Plan</span>
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {bookings.map((booking) => (
            <article
              key={booking.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                  <p className="font-mono text-xs font-semibold text-slate-500">
                    {booking.bookingCode} ·{' '}
                    {new Date(booking.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                    {booking.packageName} Plan · {booking.plantCapacityKw} kW
                  </h2>
                </div>
                <div className="flex items-baseline sm:flex-col sm:items-end justify-between gap-2">
                  <span className="font-mono tabular-nums text-xl font-extrabold text-slate-900">
                    Rs. {formatInr(booking.totalAmountInr)}
                  </span>
                  <div className="text-xs font-semibold text-slate-700">
                    <span
                      className={
                        booking.paymentStatus === 'verified'
                          ? 'text-emerald-700'
                          : booking.paymentStatus === 'rejected'
                            ? 'text-red-600'
                            : 'text-amber-700'
                      }
                    >
                      {formatPaymentStatus(booking.paymentStatus)}
                    </span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span className="text-slate-800">
                      {formatServiceStatus(booking.serviceStatus || 'pending_assignment')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Customer &amp; Visits</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {booking.customerName}
                  </p>
                  <p className="font-mono tabular-nums text-xs text-slate-600">
                    {booking.visitsCompleted ?? 0} / {booking.cleaningsPerYear} cleanings completed
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Plant &amp; Inverter</p>
                  <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                    {booking.plantCapacityKw} kW Plant · {booking.inverterCapacityKw} kW Inverter
                  </p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {booking.panelCount} panels · UTR {booking.utrNumber}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Assigned Service Partner</p>
                  {booking.assignedPartnerName ? (
                    <div className="mt-0.5">
                      <p className="font-semibold text-slate-900">
                        {booking.assignedPartnerName}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-0.5">
                        {booking.assignedPartnerPhone && (
                          <a
                            href={`tel:${booking.assignedPartnerPhone}`}
                            className="inline-flex items-center gap-1 font-mono font-semibold text-amber-700 hover:underline"
                          >
                            <Phone className="w-3 h-3" aria-hidden="true" />
                            <span>{booking.assignedPartnerPhone}</span>
                          </a>
                        )}
                        {booking.scheduledDate && (
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                            <span>{booking.scheduledDate}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600 mt-1">
                      Technician assignment in progress
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-xs text-slate-500">GPS &amp; Address</p>
                  <p className="text-xs text-slate-700 mt-0.5 line-clamp-2">
                    {booking.address}
                  </p>
                  <a
                    href={`https://maps.google.com/?q=${booking.latitude},${booking.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-700 hover:text-amber-800 underline underline-offset-2"
                  >
                    <MapPin className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {booking.latitude.toFixed(5)}, {booking.longitude.toFixed(5)}
                    </span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[11px] font-medium text-slate-500 mb-1">
                    Plant Photo
                  </p>
                  <div className="rounded-xl overflow-hidden border border-slate-200 h-24 sm:h-32 bg-slate-100">
                    <ResilientImage
                      src={booking.plantPhotoDataUrl}
                      alt="Solar plant"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 mb-1">
                    House Front
                  </p>
                  <div className="rounded-xl overflow-hidden border border-slate-200 h-24 sm:h-32 bg-slate-100">
                    <ResilientImage
                      src={booking.houseFrontPhotoDataUrl}
                      alt="House front"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                {booking.paymentScreenshotDataUrl && (
                  <div>
                    <p className="text-[11px] font-medium text-slate-500 mb-1">
                      UPI Payment Proof
                    </p>
                    <div className="rounded-xl overflow-hidden border border-slate-200 h-24 sm:h-32 bg-slate-100">
                      <ResilientImage
                        src={booking.paymentScreenshotDataUrl}
                        alt="UPI payment screenshot"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}
              </div>

              {booking.visits && booking.visits.length > 0 && (
                <div className="mt-5 pt-5 border-t border-slate-200">
                  <p className="text-xs font-semibold text-slate-800 mb-3">
                    Completed Service Visit Logs
                  </p>
                  <div className="space-y-3">
                    {booking.visits.map((visit) => (
                      <div
                        key={visit.id}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-slate-900">
                            Visit #{visit.visitNumber} · By {visit.partnerName}
                          </span>
                          <span className="font-mono text-slate-500">
                            {new Date(visit.completedAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-700">
                          {visit.checklistSummary}
                        </p>
                        {visit.technicianNotes && (
                          <p className="mt-1 text-xs text-slate-600">
                            Note: {visit.technicianNotes}
                          </p>
                        )}
                        <div className="mt-3 grid grid-cols-2 gap-3 max-w-md">
                          <div>
                            <p className="text-[11px] text-slate-500 mb-1">Before</p>
                            <div className="rounded-lg overflow-hidden border border-slate-200 h-24 bg-slate-100">
                              <ResilientImage
                                src={visit.beforePhotoDataUrl}
                                alt={`Visit ${visit.visitNumber} before cleaning`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-500 mb-1">After</p>
                            <div className="rounded-lg overflow-hidden border border-slate-200 h-24 bg-slate-100">
                              <ResilientImage
                                src={visit.afterPhotoDataUrl}
                                alt={`Visit ${visit.visitNumber} after cleaning`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
