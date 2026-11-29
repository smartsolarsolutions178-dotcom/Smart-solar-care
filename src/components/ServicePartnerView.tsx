import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Navigation,
  Phone,
  RefreshCw,
  Wrench,
  X,
} from 'lucide-react';
import type { PasscodeSessionUser } from '../App.tsx';
import {
  formatServiceStatus,
  PACKAGE_MAP,
  type PackageId,
  PARTNER_CHECKLISTS,
} from '../data/solarData.ts';
import { signInWithGoogleResilient } from '../lib/firebase.ts';
import type { ServicePartnerRecord } from './AdminPanelView.tsx';
import type { SavedBookingRecord } from './BookingFlowModal.tsx';
import { PhotoUploadField } from './PhotoUploadField.tsx';
import { PWAInstallButton, RouteInstallStrip } from './PWAInstallBanner.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface ServicePartnerViewProps {
  isSignedIn: boolean;
  authReady: boolean;
  userRole: 'customer' | 'partner' | 'admin' | null;
  userEmail: string | null;
  userDisplayName: string | null;
  partnerProfile: ServicePartnerRecord | null;
  getAuthToken: () => Promise<string | null>;
  onPasscodeLoginSuccess: (token: string, user: PasscodeSessionUser) => void;
  onRefreshRole: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

type JobFilterTab = 'active' | 'completed';

export function ServicePartnerView({
  isSignedIn,
  authReady,
  userRole,
  userEmail,
  userDisplayName,
  partnerProfile,
  getAuthToken,
  onPasscodeLoginSuccess,
  onRefreshRole,
  onSignOut,
}: ServicePartnerViewProps) {
  const [jobs, setJobs] = useState<SavedBookingRecord[]>([]);
  const [partners, setPartners] = useState<ServicePartnerRecord[]>([]);
  const [selectedPartnerFilter, setSelectedPartnerFilter] = useState<string>('');
  const [activeTab, setActiveTab] = useState<JobFilterTab>('active');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Mobile/Email + PIN login state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [identifierInput, setIdentifierInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinSigningIn, setPinSigningIn] = useState(false);

  // Self-registration state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSubmittedPartner, setRegSubmittedPartner] = useState<{
    name: string;
    phone: string;
    email: string;
    cityArea: string;
  } | null>(null);

  const [updatingJobId, setUpdatingJobId] = useState<number | null>(null);

  // Visit completion drawer state
  const [completingJob, setCompletingJob] =
    useState<SavedBookingRecord | null>(null);
  const [beforePhoto, setBeforePhoto] = useState('');
  const [afterPhoto, setAfterPhoto] = useState('');
  const [checkedItems, setCheckedItems] = useState<string[]>([]);
  const [technicianNotes, setTechnicianNotes] = useState('');
  const [visitError, setVisitError] = useState('');
  const [submittingVisit, setSubmittingVisit] = useState(false);

  const loadJobs = useCallback(
    async (partnerFilterId?: string) => {
      setLoading(true);
      setError('');
      try {
        const token = await getAuthToken();
        if (!token) {
          throw new Error('Authentication session missing. Please sign in again.');
        }
        const query = partnerFilterId
          ? `?partnerId=${encodeURIComponent(partnerFilterId)}`
          : '';
        const response = await fetch(`/api/partner/jobs${query}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error || 'Could not load assigned jobs.');
        }
        setJobs(payload.jobs || []);
        if (Array.isArray(payload.partners)) {
          setPartners(payload.partners);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to fetch service jobs.',
        );
      } finally {
        setLoading(false);
      }
    },
    [getAuthToken],
  );

  useEffect(() => {
    if (isSignedIn && (userRole === 'partner' || userRole === 'admin')) {
      loadJobs(selectedPartnerFilter);
    }
  }, [isSignedIn, userRole, selectedPartnerFilter, loadJobs]);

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

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (identifierInput.trim().length < 3 || pinInput.trim().length < 4) {
      setError('Enter your registered Mobile / Email and 4+ character PIN.');
      return;
    }

    setPinSigningIn(true);
    setError('');
    try {
      const response = await fetch('/api/auth/partner-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifierInput.trim(),
          passcode: pinInput.trim(),
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Partner sign-in failed.');
      }
      setPinInput('');
      onPasscodeLoginSuccess(payload.token, payload.user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sign in with PIN.',
      );
    } finally {
      setPinSigningIn(false);
    }
  };

  const handlePartnerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    if (regName.trim().length < 2) {
      setRegError('Enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setRegError('Enter a valid email address.');
      return;
    }
    if (regPhone.replace(/\D/g, '').length < 10) {
      setRegError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (regCity.trim().length < 2) {
      setRegError('Enter your city or service zone.');
      return;
    }
    if (regPin.trim().length < 4) {
      setRegError('Create a PIN of at least 4 characters.');
      return;
    }

    setRegSubmitting(true);
    try {
      const response = await fetch('/api/auth/partner-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim().toLowerCase(),
          phone: regPhone.trim(),
          cityArea: regCity.trim(),
          passcode: regPin.trim(),
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Could not submit registration.');
      }

      setRegSubmittedPartner({
        name: payload.partner.name,
        phone: payload.partner.phone,
        email: payload.partner.email,
        cityArea: payload.partner.cityArea,
      });
      setIdentifierInput(payload.partner.phone);
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegCity('');
      setRegPin('');
    } catch (err) {
      setRegError(
        err instanceof Error ? err.message : 'Unable to register partner.',
      );
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleStatusStep = async (
    jobId: number,
    nextStatus: 'en_route' | 'in_progress',
  ) => {
    if (!isSignedIn) return;
    setUpdatingJobId(jobId);
    setError('');
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const response = await fetch(`/api/partner/jobs/${jobId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to update job status.');
      }
      await loadJobs(selectedPartnerFilter);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not update status.',
      );
    } finally {
      setUpdatingJobId(null);
    }
  };

  const openVisitCompletion = (job: SavedBookingRecord) => {
    setCompletingJob(job);
    setBeforePhoto('');
    setAfterPhoto('');
    const pkgId = (job.packageId as PackageId) || 'basic';
    setCheckedItems(PARTNER_CHECKLISTS[pkgId] || PARTNER_CHECKLISTS.basic);
    setTechnicianNotes('');
    setVisitError('');
  };

  const toggleChecklistItem = (item: string) => {
    setCheckedItems((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    );
  };

  const handleSubmitVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn || !completingJob) return;

    if (!beforePhoto) {
      setVisitError('Capture or upload a Before Cleaning rooftop photo.');
      return;
    }
    if (!afterPhoto) {
      setVisitError('Capture or upload an After Cleaning rooftop photo.');
      return;
    }
    if (checkedItems.length === 0) {
      setVisitError('Select at least one completed checklist item.');
      return;
    }

    setSubmittingVisit(true);
    setVisitError('');
    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Session expired. Please sign in again.');
      const response = await fetch(
        `/api/partner/jobs/${completingJob.id}/visits`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            beforePhotoDataUrl: beforePhoto,
            afterPhotoDataUrl: afterPhoto,
            checklistSummary: checkedItems.join(' · '),
            technicianNotes: technicianNotes.trim() || null,
          }),
        },
      );
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to submit visit proof.');
      }
      setCompletingJob(null);
      await loadJobs(selectedPartnerFilter);
    } catch (err) {
      setVisitError(
        err instanceof Error ? err.message : 'Unable to complete visit.',
      );
    } finally {
      setSubmittingVisit(false);
    }
  };

  const visibleJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (activeTab === 'completed') {
        return job.serviceStatus === 'completed';
      }
      return job.serviceStatus !== 'completed';
    });
  }, [jobs, activeTab]);

  if (!authReady && !isSignedIn) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 flex flex-col items-center justify-center text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin mb-2" aria-hidden="true" />
        <p className="text-sm font-medium">Loading Service Partner App...</p>
      </main>
    );
  }

  if (!isSignedIn || (userRole !== 'partner' && userRole !== 'admin')) {
    return (
      <main className="max-w-lg mx-auto px-4 py-8 sm:py-12">
        <RouteInstallStrip appKind="partner" />

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="text-center">
            <Wrench
              className="w-9 h-9 text-amber-700 mx-auto mb-3"
              aria-hidden="true"
            />
            <h1 className="text-xl font-bold text-slate-900">
              Service Partner Field App
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Log in with your registered Mobile Number / Email &amp; PIN or
              Google account to view assigned rooftop jobs, GPS routes, and
              upload visit proof.
            </p>
          </div>

          {isSignedIn && userRole !== 'partner' && userRole !== 'admin' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <span>
                Google signed in as <strong>{userEmail}</strong> (not registered
                under Service Partners). Sign in with Partner PIN below or ask
                Admin to add this email.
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

          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setError('');
              }}
              className={`min-h-[40px] px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
                authMode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Partner Login
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setRegError('');
                setRegSubmittedPartner(null);
              }}
              className={`min-h-[40px] px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
                authMode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              New Partner Register
            </button>
          </div>

          {authMode === 'login' ? (
            <>
              <form onSubmit={handlePinLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="partner-login-identifier"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Registered Mobile Number or Email
                  </label>
                  <input
                    id="partner-login-identifier"
                    type="text"
                    required
                    placeholder="e.g., 9876543210 or partner@gmail.com"
                    value={identifierInput}
                    onChange={(e) => setIdentifierInput(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="partner-login-pin"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Partner Login PIN / Passcode
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="partner-login-pin"
                      type="password"
                      required
                      minLength={4}
                      autoComplete="current-password"
                      placeholder="Enter your PIN"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                    />
                  </div>
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-red-600">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={pinSigningIn}
                  className="w-full min-h-[48px] px-6 py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2"
                >
                  {pinSigningIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Sign In to Partner App</span>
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
                <PWAInstallButton appKind="partner" label="Install Partner App" />
              </div>
            </>
          ) : regSubmittedPartner ? (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Registration Submitted — Waiting for Admin Approval
                    </h2>
                    <p className="text-xs text-slate-700 mt-1">
                      Your Service Partner request has been sent to the Smart
                      Solar Admin. Your Partner ID will become active as soon
                      as the Admin approves it.
                    </p>
                  </div>
                </div>
                <div className="pt-2 border-t border-emerald-200/70 text-xs text-slate-700 space-y-0.5">
                  <p>
                    <strong>Name:</strong> {regSubmittedPartner.name}
                  </p>
                  <p>
                    <strong>Mobile:</strong>{' '}
                    <span className="font-mono">{regSubmittedPartner.phone}</span>
                  </p>
                  <p>
                    <strong>Zone:</strong> {regSubmittedPartner.cityArea}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className="w-full min-h-[46px] px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl"
              >
                Go to Partner Login
              </button>
            </div>
          ) : (
            <form onSubmit={handlePartnerRegister} className="space-y-4">
              <p className="text-xs text-slate-600">
                Apply for a Service Partner ID. After Admin verification &amp;
                approval, you can log in and receive rooftop cleaning jobs.
              </p>

              <div>
                <label
                  htmlFor="reg-partner-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="reg-partner-name"
                  type="text"
                  required
                  placeholder="e.g., Vikram Singh"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reg-partner-phone"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Mobile Number
                  </label>
                  <input
                    id="reg-partner-phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    placeholder="10-digit mobile"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-partner-city"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    City / Service Area
                  </label>
                  <input
                    id="reg-partner-city"
                    type="text"
                    required
                    placeholder="e.g., Jaipur West"
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-partner-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Email Address
                </label>
                <input
                  id="reg-partner-email"
                  type="email"
                  required
                  placeholder="technician@gmail.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-partner-pin"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Create Login PIN / Passcode (4+ characters)
                </label>
                <input
                  id="reg-partner-pin"
                  type="password"
                  required
                  minLength={4}
                  autoComplete="new-password"
                  placeholder="Choose a PIN for logging in"
                  value={regPin}
                  onChange={(e) => setRegPin(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono text-sm"
                />
              </div>

              {regError && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {regError}
                </p>
              )}

              <button
                type="submit"
                disabled={regSubmitting}
                className="w-full min-h-[48px] px-6 py-3 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2"
              >
                {regSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Submitting Registration...</span>
                  </>
                ) : (
                  <span>Submit Partner Registration</span>
                )}
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      <RouteInstallStrip appKind="partner" />

      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-amber-700">
            {userRole === 'admin'
              ? 'Admin Supervisor Mode · Field Operations'
              : `Service Partner · ${partnerProfile?.cityArea || 'Field Team'}`}
          </p>
          <h1 className="text-xl font-bold text-slate-900 mt-0.5">
            {partnerProfile?.name || userDisplayName || userEmail}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton
            appKind="partner"
            label="Install Partner App"
            compact
          />
          {userRole === 'admin' && partners.length > 0 && (
            <select
              aria-label="Filter jobs by service partner"
              value={selectedPartnerFilter}
              onChange={(e) => setSelectedPartnerFilter(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800"
            >
              <option value="">All Assigned &amp; Pending Jobs</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.cityArea})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => loadJobs(selectedPartnerFilter)}
            disabled={loading}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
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
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('active')}
          className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'active'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Active Jobs ({jobs.filter((j) => j.serviceStatus !== 'completed').length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('completed')}
          className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'completed'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Completed ({jobs.filter((j) => j.serviceStatus === 'completed').length})
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading && jobs.length === 0 ? (
        <div className="py-12 flex flex-col items-center text-slate-600">
          <Loader2 className="w-6 h-6 animate-spin mb-2" aria-hidden="true" />
          <p className="text-sm font-medium">Loading service schedule...</p>
        </div>
      ) : visibleJobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <p className="text-base font-bold text-slate-900">
            {activeTab === 'active'
              ? 'No Active Jobs Assigned'
              : 'No Completed Visits Yet'}
          </p>
          <p className="mt-1.5 text-sm text-slate-600">
            {activeTab === 'active'
              ? 'Jobs assigned to your profile by the Admin Panel will appear here with GPS navigation and checklists.'
              : 'Completed rooftop visits with before/after photos appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleJobs.map((job) => {
            const pkg = PACKAGE_MAP[(job.packageId as PackageId) || 'basic'];
            const status = job.serviceStatus || 'pending_assignment';
            const isBusy = updatingJobId === job.id;

            return (
              <article
                key={job.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-200">
                  <div>
                    <p className="font-mono text-xs font-semibold text-slate-500">
                      {job.bookingCode} ·{' '}
                      {job.scheduledDate ? (
                        <span className="inline-flex items-center gap-1 text-slate-800">
                          <Calendar className="w-3 h-3" aria-hidden="true" />
                          {job.scheduledDate}
                        </span>
                      ) : (
                        'Date flexible'
                      )}
                    </p>
                    <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                      {job.customerName} · {job.packageName} ({job.plantCapacityKw} kW)
                    </h2>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-xs font-bold text-amber-800">
                      {formatServiceStatus(status)}
                    </span>
                    <p className="font-mono tabular-nums text-xs text-slate-500 mt-0.5">
                      Visit {(job.visitsCompleted ?? 0) + (status === 'completed' ? 0 : 1)} of{' '}
                      {job.cleaningsPerYear}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                    <p className="text-xs font-semibold text-slate-500">
                      Equipment &amp; Scope
                    </p>
                    <p className="font-mono tabular-nums font-bold text-slate-900 mt-1">
                      {job.plantCapacityKw} kW Plant · {job.inverterCapacityKw} kW Inverter ·{' '}
                      {job.panelCount} Panels
                    </p>
                    <p className="text-xs text-slate-600 mt-1">{pkg?.summary}</p>
                    {job.adminNotes && (
                      <p className="text-xs font-medium text-amber-800 mt-1.5">
                        Dispatch note: {job.adminNotes}
                      </p>
                    )}
                  </div>

                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex flex-col justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        Site Address
                      </p>
                      <p className="text-xs text-slate-800 mt-1">{job.address}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href={`tel:${job.mobileNumber}`}
                        className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-900 inline-flex items-center justify-center gap-1.5"
                      >
                        <Phone className="w-4 h-4" aria-hidden="true" />
                        <span>Call {job.mobileNumber}</span>
                      </a>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${job.latitude},${job.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Navigation className="w-4 h-4" aria-hidden="true" />
                        <span>Navigate GPS</span>
                      </a>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-slate-500 mb-1">
                      Customer Plant Photo
                    </p>
                    <div className="rounded-xl overflow-hidden border border-slate-200 h-28 bg-slate-100">
                      <ResilientImage
                        src={job.plantPhotoDataUrl}
                        alt="Solar plant reference"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-slate-500 mb-1">
                      House Front Reference
                    </p>
                    <div className="rounded-xl overflow-hidden border border-slate-200 h-28 bg-slate-100">
                      <ResilientImage
                        src={job.houseFrontPhotoDataUrl}
                        alt="House front reference"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>

                {status !== 'completed' && (
                  <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                    {status === 'assigned' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusStep(job.id, 'en_route')}
                        className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-sm font-semibold text-slate-900"
                      >
                        {isBusy ? 'Updating...' : 'Start Travel (En Route)'}
                      </button>
                    )}
                    {(status === 'assigned' || status === 'en_route') && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusStep(job.id, 'in_progress')}
                        className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
                      >
                        {isBusy ? 'Updating...' : 'Arrived & Start Cleaning'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!job.assignedPartnerId}
                      onClick={() => openVisitCompletion(job)}
                      className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {job.assignedPartnerId
                          ? 'Complete Visit & Upload Proof'
                          : 'Assign Partner in Admin First'}
                      </span>
                    </button>
                  </div>
                )}

                {job.visits && job.visits.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 space-y-2">
                    <p className="text-xs font-semibold text-slate-700">
                      Logged Visit Proof
                    </p>
                    {job.visits.map((visit) => (
                      <div
                        key={visit.id}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-2"
                      >
                        <div className="flex justify-between">
                          <span className="font-bold text-slate-900">
                            Visit #{visit.visitNumber}
                          </span>
                          <span className="font-mono text-slate-500">
                            {new Date(visit.completedAt).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                        <p className="text-slate-700">{visit.checklistSummary}</p>
                        <div className="grid grid-cols-2 gap-2 max-w-sm">
                          <img
                            src={visit.beforePhotoDataUrl}
                            alt="Before cleaning"
                            className="h-20 w-full object-cover rounded-lg border border-slate-200"
                          />
                          <img
                            src={visit.afterPhotoDataUrl}
                            alt="After cleaning"
                            className="h-20 w-full object-cover rounded-lg border border-slate-200"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {completingJob && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Complete solar service visit"
        >
          <div className="bg-white w-full sm:max-w-xl max-h-[92dvh] sm:rounded-2xl rounded-t-3xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {completingJob.bookingCode} · {completingJob.packageName} Plan
                </p>
                <h2 className="text-lg font-bold text-slate-900">
                  Log Visit Proof &amp; Checklist
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCompletingJob(null)}
                aria-label="Close visit form"
                className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitVisit}
              className="flex-1 overflow-y-auto p-5 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PhotoUploadField
                  id="visit-before-photo"
                  label="Before Cleaning Photo"
                  hint="Dusty / uncleaned panel surface"
                  value={beforePhoto}
                  onChange={setBeforePhoto}
                />
                <PhotoUploadField
                  id="visit-after-photo"
                  label="After Cleaning Photo"
                  hint="Spotless rinsed panels"
                  value={afterPhoto}
                  onChange={setAfterPhoto}
                />
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-800 mb-2">
                  {completingJob.packageName} Package Checklist
                </p>
                <div className="space-y-2">
                  {(
                    PARTNER_CHECKLISTS[
                      (completingJob.packageId as PackageId) || 'basic'
                    ] || PARTNER_CHECKLISTS.basic
                  ).map((item) => {
                    const checked = checkedItems.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleChecklistItem(item)}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-medium flex items-center gap-3 transition-colors ${
                          checked
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-emerald-700 text-white'
                              : 'border border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        </span>
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="technician-notes"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Technician Notes (Optional)
                </label>
                <textarea
                  id="technician-notes"
                  rows={2}
                  placeholder="e.g., Replaced 1 loose MC4 clip, panels running at peak output"
                  value={technicianNotes}
                  onChange={(e) => setTechnicianNotes(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 text-sm text-slate-900"
                />
              </div>

              {visitError && (
                <p className="text-xs font-medium text-red-600">{visitError}</p>
              )}

              <button
                type="submit"
                disabled={submittingVisit}
                className="w-full min-h-[48px] px-5 py-3 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2"
              >
                {submittingVisit ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Saving Visit Proof...</span>
                  </>
                ) : (
                  <span>Submit Visit Proof &amp; Complete Job</span>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
