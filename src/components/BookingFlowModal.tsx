import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  QrCode,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  formatInr,
  PACKAGE_MAP,
  type PackageId,
  SOLAR_PACKAGES,
} from '../data/solarData.ts';
import { auth, signInWithGoogleResilient } from '../lib/firebase.ts';
import { PhotoUploadField } from './PhotoUploadField.tsx';
import { ResilientImage } from './ResilientImage.tsx';

export interface ServiceVisitRecord {
  id: number;
  bookingId: number;
  partnerId: number;
  partnerName: string;
  visitNumber: number;
  beforePhotoDataUrl: string;
  afterPhotoDataUrl: string;
  checklistSummary: string;
  technicianNotes: string | null;
  completedAt: string;
}

export interface SavedBookingRecord {
  id: number;
  bookingCode: string;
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
  paymentScreenshotDataUrl?: string;
  utrNumber?: string;
  paymentStatus: string;
  serviceStatus?: string;
  assignedPartnerId?: number | null;
  assignedPartnerName?: string | null;
  assignedPartnerPhone?: string | null;
  assignedPartnerCity?: string | null;
  scheduledDate?: string | null;
  adminNotes?: string | null;
  visitsCompleted?: number;
  visits?: ServiceVisitRecord[];
  customerEmail?: string;
  createdAt: string;
}

interface BookingFlowModalProps {
  isOpen: boolean;
  initialPackageId: PackageId;
  initialPlantCapacityKw: number;
  currentUser: User | null;
  upiVpa: string;
  upiMerchantName: string;
  onClose: () => void;
  onBookingSuccess: (booking: SavedBookingRecord) => void;
  onViewMyBookings: () => void;
}

type BookingStep = 'details' | 'payment' | 'confirmed';

export function BookingFlowModal({
  isOpen,
  initialPackageId,
  initialPlantCapacityKw,
  currentUser,
  upiVpa,
  upiMerchantName,
  onClose,
  onBookingSuccess,
  onViewMyBookings,
}: BookingFlowModalProps) {
  const [step, setStep] = useState<BookingStep>('details');
  const [packageId, setPackageId] = useState<PackageId>(initialPackageId);
  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [plantCapacityStr, setPlantCapacityStr] = useState(
    String(initialPlantCapacityKw || 5),
  );
  const [inverterCapacityStr, setInverterCapacityStr] = useState(
    String(initialPlantCapacityKw || 5),
  );
  const [panelCountStr, setPanelCountStr] = useState(
    String(Math.max(1, Math.round((initialPlantCapacityKw || 5) * 2))),
  );
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const [plantPhotoDataUrl, setPlantPhotoDataUrl] = useState('');
  const [houseFrontPhotoDataUrl, setHouseFrontPhotoDataUrl] = useState('');

  const [paymentScreenshotDataUrl, setPaymentScreenshotDataUrl] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedBooking, setSavedBooking] = useState<SavedBookingRecord | null>(
    null,
  );

  useEffect(() => {
    if (isOpen) {
      setStep('details');
      setPackageId(initialPackageId);
      const cap = initialPlantCapacityKw > 0 ? initialPlantCapacityKw : 5;
      setPlantCapacityStr(String(cap));
      setInverterCapacityStr(String(cap));
      setPanelCountStr(String(Math.max(1, Math.round(cap * 2))));
      setFieldErrors({});
      setSubmitError('');
      setSavedBooking(null);
      if (currentUser?.displayName && !customerName) {
        setCustomerName(currentUser.displayName);
      }
    }
  }, [isOpen, initialPackageId, initialPlantCapacityKw, currentUser]);

  const selectedPackage = PACKAGE_MAP[packageId];
  const parsedCapacity = parseFloat(plantCapacityStr);
  const effectiveCapacity =
    Number.isFinite(parsedCapacity) && parsedCapacity > 0 ? parsedCapacity : 0;
  const totalAmountInr = Math.round(
    effectiveCapacity * selectedPackage.ratePerKw,
  );

  const upiUri = useMemo(() => {
    const params = new URLSearchParams({
      pa: upiVpa,
      pn: upiMerchantName,
      am: String(Math.max(1, totalAmountInr)),
      cu: 'INR',
      tn: `Solar ${selectedPackage.name} ${effectiveCapacity}kW`,
    });
    return `upi://pay?${params.toString()}`;
  }, [upiVpa, upiMerchantName, totalAmountInr, selectedPackage.name, effectiveCapacity]);

  if (!isOpen) return null;

  const handleFetchGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setGpsLoading(true);
    setGpsError('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(Number(position.coords.latitude.toFixed(6)));
        setLongitude(Number(position.coords.longitude.toFixed(6)));
        setGpsAccuracy(
          position.coords.accuracy
            ? Math.round(position.coords.accuracy)
            : null,
        );
        setFieldErrors((prev) => {
          const next = { ...prev };
          delete next.gps;
          return next;
        });
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            'Location permission was denied. Please enable GPS access in your browser settings and try again.',
          );
        } else if (err.code === err.TIMEOUT) {
          setGpsError('GPS signal timed out. Move to an open area and retry.');
        } else {
          setGpsError('Unable to fetch GPS coordinates. Please try again.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const validateStep1 = (): boolean => {
    const errors: Record<string, string> = {};
    if (customerName.trim().length < 2) {
      errors.customerName = 'Enter your full name.';
    }
    const cleanMobile = mobileNumber.replace(/\D/g, '');
    const normalizedMobile =
      cleanMobile.length === 12 && cleanMobile.startsWith('91')
        ? cleanMobile.slice(2)
        : cleanMobile;
    if (!/^[6-9]\d{9}$/.test(normalizedMobile)) {
      errors.mobileNumber = 'Enter a valid 10-digit Indian mobile number.';
    }

    const cap = parseFloat(plantCapacityStr);
    if (!Number.isFinite(cap) || cap < 1 || cap > 500) {
      errors.plantCapacity = 'Enter plant capacity between 1 and 500 kW.';
    }

    const inv = parseFloat(inverterCapacityStr);
    if (!Number.isFinite(inv) || inv < 0.5 || inv > 500) {
      errors.inverterCapacity = 'Enter inverter capacity in kW.';
    }

    const panels = parseInt(panelCountStr, 10);
    if (!Number.isFinite(panels) || panels < 1 || panels > 2000) {
      errors.panelCount = 'Enter total number of solar panels.';
    }

    if (!plantPhotoDataUrl) {
      errors.plantPhoto = 'Upload a photo of your solar plant.';
    }
    if (!houseFrontPhotoDataUrl) {
      errors.houseFrontPhoto = 'Upload a photo of the house front.';
    }
    if (address.trim().length < 8) {
      errors.address = 'Enter your complete rooftop address.';
    }
    if (latitude === null || longitude === null) {
      errors.gps = 'Tap "Fetch GPS Location" to capture exact coordinates.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateStep1()) {
      setSubmitError('');
      setStep('payment');
    }
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiVpa);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setCopiedUpi(false);
    }
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!paymentScreenshotDataUrl) {
      errors.paymentScreenshot = 'Upload your UPI payment screenshot.';
    }
    const cleanUtr = utrNumber.trim().toUpperCase();
    if (!/^[A-Z0-9]{10,24}$/.test(cleanUtr)) {
      errors.utrNumber =
        'Enter a valid 10–24 character UPI UTR / transaction reference number.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    setSubmitError('');

    try {
      let activeUser = auth.currentUser || currentUser;
      if (!activeUser) {
        const result = await signInWithGoogleResilient();
        if (result.redirected) {
          return;
        }
        activeUser = result.user;
      }
      if (!activeUser) {
        throw new Error('Please complete Google sign-in to submit your booking.');
      }

      const idToken = await activeUser.getIdToken();
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          packageId,
          customerName: customerName.trim(),
          mobileNumber: mobileNumber.trim(),
          plantCapacityKw: parseFloat(plantCapacityStr),
          inverterCapacityKw: parseFloat(inverterCapacityStr),
          panelCount: parseInt(panelCountStr, 10),
          address: address.trim(),
          latitude,
          longitude,
          gpsAccuracyMeters: gpsAccuracy,
          plantPhotoDataUrl,
          houseFrontPhotoDataUrl,
          paymentScreenshotDataUrl,
          utrNumber: cleanUtr,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Could not save booking.');
      }

      setSavedBooking(payload.booking);
      onBookingSuccess(payload.booking);
      setStep('confirmed');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to submit booking. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="bg-white w-full sm:max-w-2xl max-h-[94dvh] sm:rounded-2xl rounded-t-3xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {step === 'payment' && (
              <button
                type="button"
                onClick={() => setStep('details')}
                aria-label="Back to plant details"
                className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700 shrink-0"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0">
              <h2
                id="booking-modal-title"
                className="text-base sm:text-lg font-bold text-slate-900 truncate"
              >
                {step === 'details' && 'Book Solar Maintenance'}
                {step === 'payment' && 'UPI QR Payment & UTR Verification'}
                {step === 'confirmed' && 'Booking Confirmed'}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {step === 'details' && 'Step 1 of 2 · Plant details, photos & GPS'}
                {step === 'payment' && 'Step 2 of 2 · Scan UPI QR & upload UTR proof'}
                {step === 'confirmed' && 'Saved to your Smart Solar Solution account'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
          {step === 'details' && (
            <form onSubmit={handleProceedToPayment} className="space-y-5" noValidate>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      Selected Plan
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {SOLAR_PACKAGES.map((pkg) => (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => setPackageId(pkg.id)}
                          className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            packageId === pkg.id
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {pkg.name} · Rs. {formatInr(pkg.ratePerKw)}/kW
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs font-medium text-slate-500">
                      Annual Total ({selectedPackage.cleaningsPerYear} visits)
                    </p>
                    <p className="font-mono tabular-nums text-2xl font-extrabold text-slate-900">
                      Rs. {formatInr(totalAmountInr)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="booking-name"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="booking-name"
                    type="text"
                    required
                    placeholder="e.g., Rajesh Sharma"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                  {fieldErrors.customerName && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {fieldErrors.customerName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="booking-mobile"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Mobile Number
                  </label>
                  <input
                    id="booking-mobile"
                    type="tel"
                    inputMode="numeric"
                    required
                    placeholder="10-digit mobile number"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                  {fieldErrors.mobileNumber && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {fieldErrors.mobileNumber}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="booking-plant-kw"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Plant Capacity (kW)
                  </label>
                  <input
                    id="booking-plant-kw"
                    type="number"
                    min={1}
                    max={500}
                    step="0.5"
                    required
                    value={plantCapacityStr}
                    onChange={(e) => setPlantCapacityStr(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                  {fieldErrors.plantCapacity && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {fieldErrors.plantCapacity}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="booking-inverter-kw"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Inverter Capacity (kW)
                  </label>
                  <input
                    id="booking-inverter-kw"
                    type="number"
                    min={0.5}
                    max={500}
                    step="0.5"
                    required
                    value={inverterCapacityStr}
                    onChange={(e) => setInverterCapacityStr(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                  {fieldErrors.inverterCapacity && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {fieldErrors.inverterCapacity}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="booking-panels"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Number of Panels
                  </label>
                  <input
                    id="booking-panels"
                    type="number"
                    min={1}
                    max={2000}
                    required
                    value={panelCountStr}
                    onChange={(e) => setPanelCountStr(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                  {fieldErrors.panelCount && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {fieldErrors.panelCount}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PhotoUploadField
                  id="upload-plant-photo"
                  label="Plant Photo"
                  hint="Rooftop solar panel array view"
                  value={plantPhotoDataUrl}
                  error={fieldErrors.plantPhoto}
                  onChange={setPlantPhotoDataUrl}
                />
                <PhotoUploadField
                  id="upload-house-photo"
                  label="House Front Photo"
                  hint="Helps technician locate property"
                  value={houseFrontPhotoDataUrl}
                  error={fieldErrors.houseFrontPhoto}
                  onChange={setHouseFrontPhotoDataUrl}
                />
              </div>

              <div>
                <label
                  htmlFor="booking-address"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Installation Address
                </label>
                <textarea
                  id="booking-address"
                  rows={2}
                  required
                  placeholder="House/Plot number, street, landmark, city, pincode"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full p-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
                {fieldErrors.address && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {fieldErrors.address}
                  </p>
                )}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Exact Rooftop GPS Location
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Captures exact latitude &amp; longitude for technician dispatch.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleFetchGps}
                    disabled={gpsLoading}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                  >
                    {gpsLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Fetching GPS...</span>
                      </>
                    ) : (
                      <>
                        <MapPin className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {latitude !== null ? 'Refresh GPS Location' : 'Fetch GPS Location'}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                {latitude !== null && longitude !== null && (
                  <div className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-mono tabular-nums text-emerald-800 font-semibold">
                      Lat: {latitude.toFixed(6)} · Lng: {longitude.toFixed(6)}
                      {gpsAccuracy !== null && ` (±${gpsAccuracy}m)`}
                    </div>
                    <a
                      href={`https://maps.google.com/?q=${latitude},${longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-900 underline underline-offset-2"
                    >
                      <span>Verify on Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}

                {(gpsError || fieldErrors.gps) && (
                  <p className="mt-2 text-xs font-medium text-red-600">
                    {gpsError || fieldErrors.gps}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-6 py-3 bg-amber-600 hover:bg-amber-700 active:scale-[0.99] text-white text-sm sm:text-base font-semibold rounded-xl transition-all"
              >
                Proceed to UPI Payment (Rs. {formatInr(totalAmountInr)})
              </button>
            </form>
          )}

          {step === 'payment' && (
            <form onSubmit={handleFinalSubmit} className="space-y-5" noValidate>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col items-center text-center">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1">
                  <QrCode className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  <span>Scan &amp; Pay via Any UPI App</span>
                </div>
                <p className="font-mono tabular-nums text-3xl font-extrabold text-slate-900">
                  Rs. {formatInr(totalAmountInr)}
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  {selectedPackage.name} Plan · {effectiveCapacity} kW ·{' '}
                  {selectedPackage.cleaningsPerYear} cleanings / 12 months
                </p>

                <div className="mt-4 p-4 bg-white rounded-2xl border border-slate-200 inline-flex items-center justify-center">
                  <QRCodeSVG
                    value={upiUri}
                    size={204}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#0F172A"
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-mono text-xs text-slate-800">
                    {upiVpa}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
                  >
                    {copiedUpi ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy UPI ID</span>
                      </>
                    )}
                  </button>
                  <a
                    href={upiUri}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                  >
                    <span>Open UPI App</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <PhotoUploadField
                id="upload-payment-screenshot"
                label="Upload Payment Screenshot"
                hint="Screenshot showing successful UPI transfer & amount"
                value={paymentScreenshotDataUrl}
                error={fieldErrors.paymentScreenshot}
                onChange={setPaymentScreenshotDataUrl}
              />

              <div>
                <label
                  htmlFor="booking-utr"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  UPI UTR / Transaction Reference Number
                </label>
                <input
                  id="booking-utr"
                  type="text"
                  required
                  placeholder="e.g., 432819405812"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
                <p className="mt-1 text-xs text-slate-500">
                  12-digit UTR number from GPay, PhonePe, Paytm, or BHIM receipt.
                </p>
                {fieldErrors.utrNumber && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {fieldErrors.utrNumber}
                  </p>
                )}
              </div>

              {!currentUser && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950">
                  When you tap submit, Google Sign-In will verify your account
                  so your booking, rooftop photos, and payment receipt are
                  linked securely to your profile.
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs font-medium text-red-700"
                >
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-6 py-3 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm sm:text-base font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-all"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Saving Booking...</span>
                  </>
                ) : currentUser ? (
                  <span>Submit Payment &amp; Confirm Booking</span>
                ) : (
                  <span>Sign in with Google &amp; Submit Booking</span>
                )}
              </button>
            </form>
          )}

          {step === 'confirmed' && savedBooking && (
            <div className="py-2 space-y-5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex items-start gap-3.5">
                <CheckCircle2
                  className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-base font-bold text-slate-900">
                    Booking Received &amp; Saved
                  </p>
                  <p className="text-sm text-slate-700 mt-1">
                    Reference{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {savedBooking.bookingCode}
                    </span>{' '}
                    has been saved. Our field coordinator will verify your UTR
                    and call {savedBooking.mobileNumber} to schedule your first
                    visit.
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Package</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {savedBooking.packageName} ({savedBooking.cleaningsPerYear} cleanings/yr)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Total Paid</p>
                  <p className="font-mono tabular-nums font-bold text-slate-900 mt-0.5">
                    Rs. {formatInr(savedBooking.totalAmountInr)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Plant Specs</p>
                  <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                    {savedBooking.plantCapacityKw} kW · {savedBooking.panelCount} panels
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">UTR Reference</p>
                  <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                    {savedBooking.utrNumber}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-slate-500">GPS Coordinates</p>
                  <p className="font-mono tabular-nums text-xs text-slate-800 mt-0.5">
                    {savedBooking.latitude.toFixed(6)}, {savedBooking.longitude.toFixed(6)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl overflow-hidden border border-slate-200">
                  <ResilientImage
                    src={savedBooking.plantPhotoDataUrl}
                    alt="Uploaded solar plant"
                    className="w-full h-24 object-cover"
                  />
                </div>
                <div className="rounded-xl overflow-hidden border border-slate-200">
                  <ResilientImage
                    src={savedBooking.houseFrontPhotoDataUrl}
                    alt="Uploaded house front"
                    className="w-full h-24 object-cover"
                  />
                </div>
                {savedBooking.paymentScreenshotDataUrl && (
                  <div className="rounded-xl overflow-hidden border border-slate-200">
                    <ResilientImage
                      src={savedBooking.paymentScreenshotDataUrl}
                      alt="Uploaded UPI screenshot"
                      className="w-full h-24 object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onViewMyBookings();
                  }}
                  className="flex-1 min-h-[48px] px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition-colors"
                >
                  View in My Bookings
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold rounded-xl transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
