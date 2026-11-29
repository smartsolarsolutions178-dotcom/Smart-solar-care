import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  AdminPanelView,
  type ServicePartnerRecord,
} from './components/AdminPanelView.tsx';
import { BookingFlowModal } from './components/BookingFlowModal.tsx';
import { MyBookingsView } from './components/MyBookingsView.tsx';
import { type AppView, MobileBottomNav, Navbar } from './components/Navbar.tsx';
import { PackagesSection } from './components/PackagesSection.tsx';
import { OfflineIndicator } from './components/PWAInstallBanner.tsx';
import { ServicePartnerView } from './components/ServicePartnerView.tsx';
import {
  BenefitsSection,
  HeroSection,
  ReviewsSection,
} from './components/WelcomeSection.tsx';
import type { PackageId } from './data/solarData.ts';
import { auth, completeRedirectSignIn } from './lib/firebase.ts';

export interface PasscodeSessionUser {
  uid: string;
  email: string;
  displayName: string | null;
  role: 'admin' | 'partner';
  partnerProfile: ServicePartnerRecord | null;
}

function getInitialViewFromUrl(): AppView {
  if (typeof window === 'undefined') return 'home';
  const path = window.location.pathname;
  if (path.startsWith('/partner')) return 'partner';
  if (path.startsWith('/admin')) return 'admin';
  if (path.startsWith('/bookings')) return 'bookings';
  return 'home';
}

function syncHeadForView(view: AppView) {
  if (typeof document === 'undefined') return;
  const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  const appleIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  const appleTitle = document.querySelector<HTMLMetaElement>(
    'meta[name="apple-mobile-web-app-title"]',
  );

  if (view === 'partner') {
    document.title = 'Smart Solar Partner — Field Technician App';
    if (manifestLink) {
      manifestLink.setAttribute('crossorigin', 'use-credentials');
      manifestLink.href = '/partner-manifest.webmanifest';
    }
    if (appleIcon) appleIcon.href = '/partner-apple-touch-icon.png';
    if (appleTitle) appleTitle.content = 'SolarPartner';
  } else if (view === 'admin') {
    document.title = 'Smart Solar Admin — Operations Console';
    if (manifestLink) {
      manifestLink.setAttribute('crossorigin', 'use-credentials');
      manifestLink.href = '/admin-manifest.webmanifest';
    }
    if (appleIcon) appleIcon.href = '/admin-apple-touch-icon.png';
    if (appleTitle) appleTitle.content = 'Solar Admin';
  } else {
    document.title = 'Smart Solar Solution — Solar Panel Cleaning & Maintenance';
    if (manifestLink) {
      manifestLink.setAttribute('crossorigin', 'use-credentials');
      manifestLink.href = '/manifest.webmanifest';
    }
    if (appleIcon) appleIcon.href = '/apple-touch-icon.png';
    if (appleTitle) appleTitle.content = 'Smart Solar';
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(getInitialViewFromUrl);
  const [plantCapacityKw, setPlantCapacityKw] = useState<number>(5);
  const [selectedPackageId, setSelectedPackageId] = useState<PackageId>('premium');
  const [isBookingOpen, setIsBookingOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userRole, setUserRole] = useState<'customer' | 'partner' | 'admin' | null>(
    null,
  );
  const [partnerProfile, setPartnerProfile] =
    useState<ServicePartnerRecord | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [sessionUser, setSessionUser] = useState<PasscodeSessionUser | null>(
    null,
  );
  const [bookingsRefreshCounter, setBookingsRefreshCounter] = useState(0);

  const [upiVpa, setUpiVpa] = useState('smartsolarsolution@upi');
  const [upiMerchantName, setUpiMerchantName] = useState('Smart Solar Solution');

  useEffect(() => {
    syncHeadForView(activeView);
  }, [activeView]);

  useEffect(() => {
    const handlePopState = () => {
      setActiveView(getInitialViewFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const fetchUserProfile = useCallback(async (user: User | null) => {
    if (!user) {
      setUserRole(null);
      setPartnerProfile(null);
      return;
    }
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setUserRole(data.role || 'customer');
        setPartnerProfile(data.partnerProfile || null);
      } else {
        setUserRole('customer');
        setPartnerProfile(null);
      }
    } catch {
      setUserRole('customer');
      setPartnerProfile(null);
    }
  }, []);

  useEffect(() => {
    completeRedirectSignIn().catch(() => null);
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      await fetchUserProfile(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, [fetchUserProfile]);

  const getAuthToken = useCallback(async (): Promise<string | null> => {
    if (sessionToken) return sessionToken;
    if (auth.currentUser) return auth.currentUser.getIdToken();
    return null;
  }, [sessionToken]);

  const handlePasscodeLoginSuccess = useCallback(
    (token: string, user: PasscodeSessionUser) => {
      setSessionToken(token);
      setSessionUser(user);
    },
    [],
  );

  const handleSignOutAll = useCallback(async () => {
    setSessionToken(null);
    setSessionUser(null);
    setUserRole(null);
    setPartnerProfile(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

  const effectiveRole = sessionUser ? sessionUser.role : userRole;
  const effectivePartnerProfile = sessionUser
    ? sessionUser.partnerProfile
    : partnerProfile;
  const effectiveEmail = sessionUser?.email || currentUser?.email || null;
  const effectiveDisplayName =
    sessionUser?.displayName || currentUser?.displayName || null;
  const isSignedIn = Boolean(sessionToken || currentUser);

  useEffect(() => {
    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.upiVpa) setUpiVpa(data.upiVpa);
        if (data?.upiMerchantName) setUpiMerchantName(data.upiMerchantName);
      })
      .catch(() => {
        // Keep default fallback merchant configuration
      });
  }, []);

  const updateUrlForView = (view: AppView) => {
    const targetPath =
      view === 'partner'
        ? '/partner'
        : view === 'admin'
          ? '/admin'
          : view === 'bookings'
            ? '/bookings'
            : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const handleNavigateHomeSection = (sectionId: string) => {
    updateUrlForView('home');
    setActiveView('home');
    requestAnimationFrame(() => {
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  };

  const handleSelectView = (view: AppView) => {
    updateUrlForView(view);
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPackageBooking = (packageId: PackageId) => {
    setSelectedPackageId(packageId);
    setIsBookingOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-[60px] md:pb-0">
      <OfflineIndicator />

      <Navbar
        activeView={activeView}
        onNavigateHomeSection={handleNavigateHomeSection}
        onSelectView={handleSelectView}
        onStartBooking={() => handleOpenPackageBooking(selectedPackageId)}
      />

      {activeView === 'home' && (
        <main className="flex-1">
          <HeroSection
            onExplorePackages={() => handleNavigateHomeSection('packages')}
            onScrollToBenefits={() => handleNavigateHomeSection('benefits')}
          />
          <BenefitsSection />
          <PackagesSection
            plantCapacityKw={plantCapacityKw}
            onChangeCapacity={setPlantCapacityKw}
            onSelectPackage={handleOpenPackageBooking}
          />
          <ReviewsSection />
        </main>
      )}

      {activeView === 'bookings' && (
        <div className="flex-1">
          <MyBookingsView
            currentUser={currentUser}
            authReady={authReady}
            refreshTrigger={bookingsRefreshCounter}
            onBackHome={() => handleNavigateHomeSection('packages')}
            onBookNew={() => handleOpenPackageBooking(selectedPackageId)}
          />
        </div>
      )}

      {activeView === 'partner' && (
        <div className="flex-1">
          <ServicePartnerView
            isSignedIn={isSignedIn}
            authReady={authReady}
            userRole={effectiveRole}
            userEmail={effectiveEmail}
            userDisplayName={effectiveDisplayName}
            partnerProfile={effectivePartnerProfile}
            getAuthToken={getAuthToken}
            onPasscodeLoginSuccess={handlePasscodeLoginSuccess}
            onRefreshRole={() => fetchUserProfile(auth.currentUser)}
            onSignOut={handleSignOutAll}
          />
        </div>
      )}

      {activeView === 'admin' && (
        <div className="flex-1">
          <AdminPanelView
            isSignedIn={isSignedIn}
            authReady={authReady}
            userRole={effectiveRole}
            userEmail={effectiveEmail}
            getAuthToken={getAuthToken}
            onPasscodeLoginSuccess={handlePasscodeLoginSuccess}
            onRefreshRole={() => fetchUserProfile(auth.currentUser)}
            onSignOut={handleSignOutAll}
            onOpenPartnerApp={() => handleSelectView('partner')}
          />
        </div>
      )}

      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs sm:text-sm text-slate-600">
          <div>
            <p className="font-bold text-slate-900">Smart Solar Solution</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Solar Panel Cleaning &amp; Preventive Rooftop Maintenance
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigateHomeSection('benefits')}
              className="hover:text-slate-900 transition-colors"
            >
              Benefits
            </button>
            <button
              type="button"
              onClick={() => handleNavigateHomeSection('packages')}
              className="hover:text-slate-900 transition-colors"
            >
              Packages
            </button>
            <button
              type="button"
              onClick={() => handleSelectView('bookings')}
              className="hover:text-slate-900 transition-colors"
            >
              My Bookings
            </button>
          </div>
        </div>
      </footer>

      <MobileBottomNav
        activeView={activeView}
        onNavigateHomeSection={handleNavigateHomeSection}
        onSelectView={handleSelectView}
      />

      <BookingFlowModal
        isOpen={isBookingOpen}
        initialPackageId={selectedPackageId}
        initialPlantCapacityKw={plantCapacityKw}
        currentUser={currentUser}
        upiVpa={upiVpa}
        upiMerchantName={upiMerchantName}
        onClose={() => setIsBookingOpen(false)}
        onBookingSuccess={() => setBookingsRefreshCounter((c) => c + 1)}
        onViewMyBookings={() => handleSelectView('bookings')}
      />
    </div>
  );
}
