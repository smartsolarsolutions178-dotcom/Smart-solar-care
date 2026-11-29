import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type { PasscodeSessionUser } from '../App.tsx';
import {
  formatInr,
  formatPaymentStatus,
  formatServiceStatus,
} from '../data/solarData.ts';
import { signInWithGoogleResilient } from '../lib/firebase.ts';
import type { SavedBookingRecord } from './BookingFlowModal.tsx';
import { PWAInstallButton, RouteInstallStrip } from './PWAInstallBanner.tsx';
import { ResilientImage } from './ResilientImage.tsx';

export interface ServicePartnerRecord {
  id: number;
  name: string;
  email: string;
  phone: string;
  cityArea: string;
  approvalStatus?: 'pending' | 'approved' | 'rejected' | string;
  isActive: boolean;
  hasPasscode?: boolean;
  activeJobsCount?: number;
  completedVisitsCount?: number;
  createdAt: string;
}

interface AdminPanelViewProps {
  isSignedIn: boolean;
  authReady: boolean;
  userRole: 'customer' | 'partner' | 'admin' | null;
  userEmail: string | null;
  getAuthToken: () => Promise<string | null>;
  onPasscodeLoginSuccess: (token: string, user: PasscodeSessionUser) => void;
  onRefreshRole: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenPartnerApp: () => void;
}

type AdminSection = 'bookings' | 'partners';
type BookingFilter = 'all' | 'pending_utr' | 'unassigned' | 'active' | 'completed';

export function AdminPanelView({
  isSignedIn,
  authReady,
  userRole,
  userEmail,
  getAuthToken,
  onPasscodeLoginSuccess,
  onRefreshRole,
  onSignOut,
  onOpenPartnerApp,
}: AdminPanelViewProps) {
  const [section, setSection] = useState<AdminSection>('bookings');
  const [bookings, setBookings] = useState<SavedBookingRecord[]>([]);
  const [partners, setPartners] = useState<ServicePartnerRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingFilter>('all');

  const [selectedBooking, setSelectedBooking] =
    useState<SavedBookingRecord | null>(null);
  const [assignPartnerId, setAssignPartnerId] = useState<string>('');
  const [scheduledDate, setScheduledDate] = useState<string>('');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [savingBooking, setSavingBooking] = useState(false);
  const [drawerError, setDrawerError] = useState('');

  // Passcode setup / login state
  const [adminStatus, setAdminStatus] = useState<{
    loaded: boolean;
    envConfigured: boolean;
    claimed: boolean;
  }>({ loaded: false, envConfigured: false, claimed: true });
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [passcodeSubmitting, setPasscodeSubmitting] = useState(false);

  // Add partner form state
  const [partnerName, setPartnerName] = useState('');
  const [partnerEmail, setPartnerEmail] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [partnerCity, setPartnerCity] = useState('');
  const [partnerPasscode, setPartnerPasscode] = useState('');
  const [partnerFormError, setPartnerFormError] = useState('');
  const [partnerSaving, setPartnerSaving] = useState(false);
  const [resetPinPartnerId, setResetPinPartnerId] = useState<number | null>(null);
  const [resetPinValue, setResetPinValue] = useState('');
  const [resetPinSaving, setResetPinSaving] = useState(false);
  const [resetPinMessage, setResetPinMessage] = useState('');

  useEffect(() => {
    fetch('/api/auth/admin-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setAdminStatus({
            loaded: true,
            envConfigured: Boolean(data.envConfigured),
            claimed: Boolean(data.claimed),
          });
        } else {
          setAdminStatus({ loaded: true, envConfigured: false, claimed: true });
        }
      })
      .catch(() => {
        setAdminStatus({ loaded: true, envConfigured: false, claimed: true });
      });
  }, []);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Authentication session missing. Please sign in again.');
      }
      const response = await fetch('/api/admin/bookings', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to load admin data.');
      }
      setBookings(payload.bookings || []);
      setPartners(payload.partners || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load admin records.',
      );
    } finally {
      setLoading(false);
    }
  }, [getAuthToken]);

  useEffect(() => {
    if (isSignedIn && userRole === 'admin') {
      loadAdminData();
    }
  }, [isSignedIn, userRole, loadAdminData]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setError('');
    try {
      const result = await signInWithGoogleResilient();
      if (!result.redirected) {
        await onRefreshRole();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handlePasscodeAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const isSetup = adminStatus.loaded && !adminStatus.claimed && !adminStatus.envConfigured;
    const trimmed = passcodeInput.trim();

    if (trimmed.length < 4) {
      setError('Admin passcode must be at least 4 characters.');
      return;
    }
    if (isSetup && trimmed !== confirmPasscodeInput.trim()) {
      setError('Passcodes do not match. Please enter the same passcode.');
      return;
    }

    setPasscodeSubmitting(true);
    setError('');
    try {
      const endpoint = isSetup ? '/api/auth/admin-setup' : '/api/auth/admin-login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmed }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to verify passcode.');
      }
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      setAdminStatus((prev) => ({ ...prev, claimed: true }));
      onPasscodeLoginSuccess(payload.token, payload.user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Passcode authentication failed.',
      );
    } finally {
      setPasscodeSubmitting(false);
    }
  };

  const openInspector = (booking: SavedBookingRecord) => {
    setSelectedBooking(booking);
    setAssignPartnerId(
      booking.assignedPartnerId ? String(booking.assignedPartnerId) : '',
    );
    setScheduledDate(booking.scheduledDate || '');
    setAdminNotes(booking.adminNotes || '');
    setDrawerError('');
  };

  const handleUpdateBooking = async (
    overrides?: Partial<{
      paymentStatus: string;
      serviceStatus: string;
    }>,
  ) => {
    if (!isSignedIn || !selectedBooking) return;
    setSavingBooking(true);
    setDrawerError('');
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const response = await fetch(`/api/admin/bookings/${selectedBooking.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          paymentStatus: overrides?.paymentStatus ?? selectedBooking.paymentStatus,
          assignedPartnerId: assignPartnerId ? Number(assignPartnerId) : null,
          scheduledDate: scheduledDate || null,
          adminNotes: adminNotes.trim() || null,
          ...(overrides?.serviceStatus
            ? { serviceStatus: overrides.serviceStatus }
            : {}),
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Could not update booking.');
      }

      await loadAdminData();
      setSelectedBooking((prev) =>
        prev
          ? {
              ...prev,
              ...payload.booking,
            }
          : null,
      );
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : 'Failed to save changes.',
      );
    } finally {
      setSavingBooking(false);
    }
  };

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) return;
    setPartnerSaving(true);
    setPartnerFormError('');
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const response = await fetch('/api/admin/partners', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: partnerName,
          email: partnerEmail,
          phone: partnerPhone,
          cityArea: partnerCity,
          passcode: partnerPasscode.trim() || undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Could not save service partner.');
      }
      setPartnerName('');
      setPartnerEmail('');
      setPartnerPhone('');
      setPartnerCity('');
      setPartnerPasscode('');
      await loadAdminData();
    } catch (err) {
      setPartnerFormError(
        err instanceof Error ? err.message : 'Unable to add partner.',
      );
    } finally {
      setPartnerSaving(false);
    }
  };

  const handleTogglePartnerActive = async (partner: ServicePartnerRecord) => {
    if (!isSignedIn) return;
    try {
      const token = await getAuthToken();
      if (!token) return;
      const response = await fetch(`/api/admin/partners/${partner.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !partner.isActive }),
      });
      if (response.ok) {
        await loadAdminData();
      }
    } catch {
      // Ignore transient toggle error
    }
  };

  const handlePartnerApproval = async (
    partnerId: number,
    approvalStatus: 'approved' | 'rejected',
  ) => {
    if (!isSignedIn) return;
    try {
      const token = await getAuthToken();
      if (!token) return;
      const response = await fetch(`/api/admin/partners/${partnerId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          approvalStatus,
          isActive: approvalStatus === 'approved',
        }),
      });
      if (response.ok) {
        await loadAdminData();
      }
    } catch {
      // Ignore transient approval error
    }
  };

  const pendingPartners = useMemo(
    () => partners.filter((p) => p.approvalStatus === 'pending'),
    [partners],
  );

  const teamPartners = useMemo(
    () => partners.filter((p) => p.approvalStatus !== 'pending'),
    [partners],
  );

  const handleSavePartnerPin = async (partnerId: number) => {
    const trimmed = resetPinValue.trim();
    if (trimmed.length < 4) {
      setResetPinMessage('PIN must be at least 4 characters.');
      return;
    }
    setResetPinSaving(true);
    setResetPinMessage('');
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Session expired.');
      const response = await fetch(`/api/admin/partners/${partnerId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ passcode: trimmed }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to update PIN.');
      }
      setResetPinPartnerId(null);
      setResetPinValue('');
      await loadAdminData();
    } catch (err) {
      setResetPinMessage(
        err instanceof Error ? err.message : 'Could not update partner PIN.',
      );
    } finally {
      setResetPinSaving(false);
    }
  };

  const stats = useMemo(() => {
    const totalBookings = bookings.length;
    const verifiedRevenue = bookings
      .filter((b) => b.paymentStatus === 'verified')
      .reduce((acc, b) => acc + b.totalAmountInr, 0);
    const pendingUtr = bookings.filter(
      (b) => b.paymentStatus === 'pending_verification',
    ).length;
    const unassigned = bookings.filter((b) => !b.assignedPartnerId).length;
    const completedVisits = bookings.reduce(
      (acc, b) => acc + (b.visitsCompleted ?? 0),
      0,
    );
    return {
      totalBookings,
      verifiedRevenue,
      pendingUtr,
      unassigned,
      completedVisits,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (
        statusFilter === 'pending_utr' &&
        b.paymentStatus !== 'pending_verification'
      ) {
        return false;
      }
      if (statusFilter === 'unassigned' && b.assignedPartnerId !== null) {
        return false;
      }
      if (
        statusFilter === 'active' &&
        (b.serviceStatus === 'completed' || !b.assignedPartnerId)
      ) {
        return false;
      }
      if (statusFilter === 'completed' && b.serviceStatus !== 'completed') {
        return false;
      }
      if (!q) return true;
      return (
        b.bookingCode.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.mobileNumber.includes(q) ||
        (b.utrNumber || '').toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q)
      );
    });
  }, [bookings, searchQuery, statusFilter]);

  if (!authReady && !isSignedIn) {
    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-16 flex flex-col items-center justify-center text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin mb-2" aria-hidden="true" />
        <p className="text-sm font-medium">Checking account permissions...</p>
      </main>
    );
  }

  if (!isSignedIn || userRole !== 'admin') {
    const isSetup = adminStatus.loaded && !adminStatus.claimed && !adminStatus.envConfigured;

    return (
      <main className="max-w-xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <RouteInstallStrip appKind="admin" />

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="text-center">
            <ShieldCheck
              className="w-9 h-9 text-amber-700 mx-auto mb-3"
              aria-hidden="true"
            />
            <h1 className="text-xl font-bold text-slate-900">
              Smart Solar Admin Console
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {isSetup
                ? 'First-time setup: create a secure Admin Passcode so you can log in from any phone browser or installed app.'
                : 'Sign in with your Admin Passcode or administrator Google account to verify UTRs and dispatch service partners.'}
            </p>
          </div>

          {isSignedIn && userRole !== 'admin' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <span>
                Google signed in as <strong>{userEmail}</strong> (non-admin).
                Use Admin Passcode below or switch account.
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[34px] px-3 py-1 rounded-lg border border-amber-300 bg-white hover:bg-amber-100 text-xs font-semibold text-slate-900 inline-flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign out Google</span>
              </button>
            </div>
          )}

          <form onSubmit={handlePasscodeAuth} className="space-y-4">
            <div>
              <label
                htmlFor="admin-passcode-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {isSetup ? 'Create Admin Passcode (4+ characters)' : 'Admin Passcode'}
              </label>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="admin-passcode-input"
                  type="password"
                  required
                  minLength={4}
                  autoComplete={isSetup ? 'new-password' : 'current-password'}
                  placeholder={isSetup ? 'Choose a strong passcode / PIN' : 'Enter Admin passcode'}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-passcode-confirm"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Confirm Admin Passcode
                </label>
                <input
                  id="admin-passcode-confirm"
                  type="password"
                  required
                  minLength={4}
                  autoComplete="new-password"
                  placeholder="Re-enter Admin passcode"
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>
            )}

            {error && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={passcodeSubmitting}
              className="w-full min-h-[48px] px-6 py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2"
            >
              {passcodeSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{isSetup ? 'Saving Passcode...' : 'Verifying...'}</span>
                </>
              ) : (
                <span>
                  {isSetup ? 'Save Passcode & Open Admin Panel' : 'Unlock Admin Panel'}
                </span>
              )}
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-xs font-medium text-slate-500 shrink-0">
              or
            </span>
            <div className="border-t border-slate-200 w-full" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="flex-1 min-w-[180px] min-h-[44px] px-4 py-2.5 border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2"
            >
              {signingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in with Google</span>
              )}
            </button>
            <PWAInstallButton appKind="admin" label="Install Admin App" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <RouteInstallStrip appKind="admin" />
      <div className="flex flex-col lg:flex-row gap-6">
        <aside className="lg:w-[240px] shrink-0">
          <div className="bg-white border border-slate-200 rounded-2xl p-3 space-y-1">
            <button
              type="button"
              onClick={() => setSection('bookings')}
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2.5 transition-colors ${
                section === 'bookings'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
              <span>Bookings &amp; UTR</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('partners')}
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 transition-colors ${
                section === 'partners'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>Service Partners</span>
              </span>
              {pendingPartners.length > 0 && (
                <span className="font-mono text-xs font-bold text-amber-600">
                  {pendingPartners.length} new
                </span>
              )}
            </button>

            <div className="pt-2 mt-2 border-t border-slate-200 space-y-2">
              <button
                type="button"
                onClick={onOpenPartnerApp}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 text-left transition-colors"
              >
                Open Service Partner App →
              </button>
              <div className="pt-1">
                <PWAInstallButton
                  appKind="partner"
                  label="Share / Install Partner App"
                  compact
                />
              </div>
            </div>
          </div>
        </aside>

        <div className="flex-1 min-w-0 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl px-5 py-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Admin Panel / {section === 'bookings' ? 'Bookings & Dispatch' : 'Service Partners'}
              </p>
              <h1 className="text-xl font-bold text-slate-900 mt-0.5">
                {section === 'bookings'
                  ? 'Customer Bookings & Payment Verification'
                  : 'Registered Field Service Partners'}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <PWAInstallButton
                appKind="admin"
                label="Install Admin App"
                compact
              />
              <button
                type="button"
                onClick={() => loadAdminData()}
                disabled={loading}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div>
              <p className="text-xs text-slate-500">Total Bookings</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-0.5">
                {stats.totalBookings}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Verified Revenue</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-0.5">
                Rs. {formatInr(stats.verifiedRevenue)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Pending UTR</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-amber-700 mt-0.5">
                {stats.pendingUtr}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Unassigned Jobs</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-0.5">
                {stats.unassigned}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Visits Logged</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-0.5">
                {stats.completedVisits}
              </p>
            </div>
          </div>

          {pendingPartners.length > 0 && section !== 'partners' && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {pendingPartners.length} New Service Partner Registration
                  {pendingPartners.length > 1 ? 's' : ''} Waiting Approval
                </p>
                <p className="text-xs text-slate-700 mt-0.5">
                  Review technician details and approve to activate their
                  Partner ID.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSection('partners')}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
              >
                Review &amp; Approve
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {section === 'bookings' ? (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search code, name, mobile, or UTR..."
                    className="w-full min-h-[40px] pl-9 pr-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600 focus:bg-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
                  {(
                    [
                      ['all', 'All'],
                      ['pending_utr', 'Pending UTR'],
                      ['unassigned', 'Unassigned'],
                      ['active', 'Active'],
                      ['completed', 'Completed'],
                    ] as [BookingFilter, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatusFilter(key)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        statusFilter === key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {loading && bookings.length === 0 ? (
                <div className="p-8 space-y-3">
                  {[1, 2, 3].map((row) => (
                    <div
                      key={row}
                      className="h-12 bg-slate-100 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredBookings.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-600">
                  No customer bookings match the selected filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50">
                        <th className="py-3 px-4">Booking</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Plan &amp; kW</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4">UTR Status</th>
                        <th className="py-3 px-4">Partner &amp; Visit</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredBookings.map((booking) => (
                        <tr
                          key={booking.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-3 px-4 align-top">
                            <p className="font-mono text-xs font-bold text-slate-900">
                              {booking.bookingCode}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                              {new Date(booking.createdAt).toLocaleDateString('en-IN')}
                            </p>
                          </td>
                          <td className="py-3 px-4 align-top">
                            <p className="font-semibold text-slate-900">
                              {booking.customerName}
                            </p>
                            <p className="font-mono tabular-nums text-xs text-slate-600">
                              {booking.mobileNumber}
                            </p>
                          </td>
                          <td className="py-3 px-4 align-top">
                            <p className="font-semibold text-slate-900">
                              {booking.packageName}
                            </p>
                            <p className="font-mono tabular-nums text-xs text-slate-600">
                              {booking.plantCapacityKw} kW · {booking.panelCount} panels
                            </p>
                          </td>
                          <td className="py-3 px-4 align-top text-right font-mono tabular-nums font-bold text-slate-900">
                            Rs. {formatInr(booking.totalAmountInr)}
                          </td>
                          <td className="py-3 px-4 align-top">
                            <p
                              className={`text-xs font-semibold ${
                                booking.paymentStatus === 'verified'
                                  ? 'text-emerald-700'
                                  : booking.paymentStatus === 'rejected'
                                    ? 'text-red-600'
                                    : 'text-amber-700'
                              }`}
                            >
                              {formatPaymentStatus(booking.paymentStatus)}
                            </p>
                            <p className="font-mono text-xs text-slate-500 mt-0.5">
                              {booking.utrNumber}
                            </p>
                          </td>
                          <td className="py-3 px-4 align-top">
                            <p className="text-xs font-semibold text-slate-800">
                              {booking.assignedPartnerName || 'Unassigned'}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {formatServiceStatus(
                                booking.serviceStatus || 'pending_assignment',
                              )}{' '}
                              · {booking.visitsCompleted ?? 0}/{booking.cleaningsPerYear}
                            </p>
                          </td>
                          <td className="py-3 px-4 align-top text-right">
                            <button
                              type="button"
                              onClick={() => openInspector(booking)}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap"
                            >
                              Inspect &amp; Assign
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleCreatePartner}
                className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  <h2 className="text-base font-bold text-slate-900">
                    Add Service Partner
                  </h2>
                </div>
                <p className="text-xs text-slate-600">
                  Register a technician&apos;s Google email so they can sign in
                  to the Service Partner App and receive assigned rooftop jobs.
                </p>

                <div>
                  <label
                    htmlFor="partner-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Technician Full Name
                  </label>
                  <input
                    id="partner-name"
                    type="text"
                    required
                    placeholder="e.g., Vikram Singh"
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Google Email (for Partner App Sign-In)
                  </label>
                  <input
                    id="partner-email"
                    type="email"
                    required
                    placeholder="technician@gmail.com"
                    value={partnerEmail}
                    onChange={(e) => setPartnerEmail(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="partner-phone"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Mobile Number
                    </label>
                    <input
                      id="partner-phone"
                      type="tel"
                      required
                      placeholder="10-digit mobile"
                      value={partnerPhone}
                      onChange={(e) => setPartnerPhone(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="partner-city"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      City / Service Zone
                    </label>
                    <input
                      id="partner-city"
                      type="text"
                      required
                      placeholder="e.g., Jaipur West"
                      value={partnerCity}
                      onChange={(e) => setPartnerCity(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="partner-passcode"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Partner App Login PIN / Passcode
                  </label>
                  <input
                    id="partner-passcode"
                    type="text"
                    required
                    minLength={4}
                    placeholder="e.g., 4580 (share with technician)"
                    value={partnerPasscode}
                    onChange={(e) => setPartnerPasscode(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 font-mono text-sm"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Technician can log into the Partner App using their Mobile
                    Number + this PIN (or Google Sign-In).
                  </p>
                </div>

                {partnerFormError && (
                  <p className="text-xs font-medium text-red-600">
                    {partnerFormError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={partnerSaving}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl"
                >
                  {partnerSaving ? 'Saving Partner...' : 'Register Service Partner'}
                </button>
              </form>

              <div className="lg:col-span-7 space-y-5">
                {pendingPartners.length > 0 && (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-2xl overflow-hidden">
                    <div className="p-4 border-b border-amber-200 flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          Pending Partner Approvals ({pendingPartners.length})
                        </h2>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Approve to activate their Partner ID for job dispatch
                          and Partner App login.
                        </p>
                      </div>
                    </div>
                    <div className="divide-y divide-amber-200/70 bg-white">
                      {pendingPartners.map((partner) => (
                        <div
                          key={partner.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-slate-900">
                                {partner.name}
                              </p>
                              <span className="text-xs font-semibold text-amber-700">
                                · Pending Approval
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {partner.email} ·{' '}
                              <span className="font-mono">{partner.phone}</span>{' '}
                              · {partner.cityArea}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handlePartnerApproval(partner.id, 'approved')
                              }
                              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <CheckCircle2
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              <span>Approve &amp; Activate</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handlePartnerApproval(partner.id, 'rejected')
                              }
                              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900">
                      Field Team ({teamPartners.length})
                    </h2>
                  </div>
                  {teamPartners.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-600">
                      No approved service partners yet. Register a technician or
                      approve a pending registration above.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {teamPartners.map((partner) => (
                        <div key={partner.id} className="p-4 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-bold text-slate-900">
                                  {partner.name}
                                </p>
                                <span
                                  className={`text-xs font-semibold ${
                                    partner.approvalStatus === 'rejected'
                                      ? 'text-red-600'
                                      : partner.isActive
                                        ? 'text-emerald-700'
                                        : 'text-slate-500'
                                  }`}
                                >
                                  ·{' '}
                                  {partner.approvalStatus === 'rejected'
                                    ? 'Declined'
                                    : partner.isActive
                                      ? 'Active'
                                      : 'Paused'}
                                </span>
                                <span
                                  className={`text-xs font-medium ${
                                    partner.hasPasscode
                                      ? 'text-slate-600'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  · {partner.hasPasscode ? 'PIN enabled' : 'No PIN set'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5">
                                {partner.email} ·{' '}
                                <span className="font-mono">{partner.phone}</span> ·{' '}
                                {partner.cityArea}
                              </p>
                              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                                {partner.activeJobsCount ?? 0} active jobs ·{' '}
                                {partner.completedVisitsCount ?? 0} visits completed
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setResetPinPartnerId(
                                    resetPinPartnerId === partner.id ? null : partner.id,
                                  );
                                  setResetPinValue('');
                                  setResetPinMessage('');
                                }}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                              >
                                {partner.hasPasscode ? 'Reset PIN' : 'Set PIN'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  partner.approvalStatus === 'rejected'
                                    ? handlePartnerApproval(partner.id, 'approved')
                                    : handleTogglePartnerActive(partner)
                                }
                                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                              >
                                {partner.approvalStatus === 'rejected'
                                  ? 'Approve & Activate'
                                  : partner.isActive
                                    ? 'Pause'
                                    : 'Activate'}
                              </button>
                            </div>
                          </div>

                          {resetPinPartnerId === partner.id && (
                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                placeholder="New 4+ char PIN"
                                value={resetPinValue}
                                onChange={(e) => setResetPinValue(e.target.value)}
                                className="flex-1 min-w-[140px] min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                              />
                              <button
                                type="button"
                                disabled={resetPinSaving}
                                onClick={() => handleSavePartnerPin(partner.id)}
                                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                              >
                                {resetPinSaving ? 'Saving...' : 'Save PIN'}
                              </button>
                              {resetPinMessage && (
                                <p className="w-full text-xs text-red-600 font-medium">
                                  {resetPinMessage}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Inspect booking and assign partner"
        >
          <div className="bg-white w-full sm:max-w-3xl max-h-[92dvh] sm:rounded-2xl rounded-t-3xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-semibold text-slate-500">
                  {selectedBooking.bookingCode}
                </p>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedBooking.customerName} · {selectedBooking.packageName} (
                  {selectedBooking.plantCapacityKw} kW)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close booking inspector"
                className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Customer &amp; Phone</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selectedBooking.customerName}
                  </p>
                  <p className="font-mono text-xs text-slate-700">
                    {selectedBooking.mobileNumber}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Plant Specs</p>
                  <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                    {selectedBooking.plantCapacityKw} kW · Inv{' '}
                    {selectedBooking.inverterCapacityKw} kW
                  </p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {selectedBooking.panelCount} panels ·{' '}
                    {selectedBooking.cleaningsPerYear} visits/yr
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">UTR &amp; Amount</p>
                  <p className="font-mono tabular-nums font-bold text-slate-900 mt-0.5">
                    Rs. {formatInr(selectedBooking.totalAmountInr)}
                  </p>
                  <p className="font-mono text-xs text-slate-700">
                    UTR: {selectedBooking.utrNumber}
                  </p>
                </div>
                <div className="sm:col-span-3 pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-700">{selectedBooking.address}</p>
                  <a
                    href={`https://maps.google.com/?q=${selectedBooking.latitude},${selectedBooking.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-700 hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {selectedBooking.latitude.toFixed(5)},{' '}
                      {selectedBooking.longitude.toFixed(5)}
                    </span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-1">
                    Plant Photo
                  </p>
                  <div className="rounded-xl overflow-hidden border border-slate-200 h-36 bg-slate-100">
                    <ResilientImage
                      src={selectedBooking.plantPhotoDataUrl}
                      alt="Plant photo"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-1">
                    House Front
                  </p>
                  <div className="rounded-xl overflow-hidden border border-slate-200 h-36 bg-slate-100">
                    <ResilientImage
                      src={selectedBooking.houseFrontPhotoDataUrl}
                      alt="House front"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                {selectedBooking.paymentScreenshotDataUrl && (
                  <div>
                    <p className="text-xs font-semibold text-slate-700 mb-1">
                      UPI Payment Screenshot
                    </p>
                    <div className="rounded-xl overflow-hidden border border-slate-200 h-36 bg-slate-100">
                      <ResilientImage
                        src={selectedBooking.paymentScreenshotDataUrl}
                        alt="UPI payment proof"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="border border-slate-200 rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      UTR Payment Verification
                    </p>
                    <p className="text-xs text-slate-600">
                      Current status:{' '}
                      <strong className="text-slate-900">
                        {formatPaymentStatus(selectedBooking.paymentStatus)}
                      </strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingBooking}
                      onClick={() =>
                        handleUpdateBooking({ paymentStatus: 'verified' })
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Verify UTR</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingBooking}
                      onClick={() =>
                        handleUpdateBooking({ paymentStatus: 'rejected' })
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reject UTR</span>
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="assign-partner-select"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Assign Service Partner
                    </label>
                    <select
                      id="assign-partner-select"
                      value={assignPartnerId}
                      onChange={(e) => setAssignPartnerId(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900"
                    >
                      <option value="">-- Select Partner --</option>
                      {partners
                        .filter((p) => p.isActive)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.cityArea})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="assign-schedule-date"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Scheduled Visit Date
                    </label>
                    <input
                      id="assign-schedule-date"
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white font-mono text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-dispatch-notes"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Dispatch Notes for Service Partner
                  </label>
                  <input
                    id="admin-dispatch-notes"
                    type="text"
                    placeholder="e.g., Customer prefers 8 AM visit, bring ladder"
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm text-slate-900"
                  />
                </div>

                {drawerError && (
                  <p className="text-xs font-medium text-red-600">
                    {drawerError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={savingBooking}
                  onClick={() => handleUpdateBooking()}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl"
                >
                  {savingBooking ? 'Saving...' : 'Save Partner Assignment & Notes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
