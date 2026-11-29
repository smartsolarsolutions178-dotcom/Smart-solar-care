import { type FormEvent, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, MessageSquarePlus, Star, X } from 'lucide-react';
import { CUSTOMER_REVIEWS, type CustomerReview } from '../data/solarData.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface WelcomeSectionProps {
  onExplorePackages: () => void;
  onScrollToBenefits: () => void;
}

export function HeroSection({
  onExplorePackages,
  onScrollToBenefits,
}: WelcomeSectionProps) {
  return (
    <section id="top" className="bg-white border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-10 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs sm:text-sm font-medium text-amber-700 tracking-tight mb-3">
              Rooftop Solar Care · Residential &amp; Commercial Plants
            </p>
            <h1 className="text-[clamp(2.1rem,4vw,3.35rem)] font-extrabold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
              Restore Peak Solar Output With Precision Panel Cleaning
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Dust, bird droppings, and hard-water residue silently block up to
              28% of rooftop generation. Smart Solar Solution delivers
              scheduled deionized washes, inverter &amp; ACDB/DCDB care, and
              structural safety checks across 12-month maintenance plans.
            </p>

            <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-3.5">
              <button
                type="button"
                onClick={onExplorePackages}
                className="min-h-[48px] px-6 py-3 bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white text-sm sm:text-base font-semibold rounded-xl transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2"
              >
                <span>Calculate Price &amp; Book</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onScrollToBenefits}
                className="min-h-[48px] px-5 py-3 text-sm sm:text-base font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors inline-flex items-center justify-center whitespace-nowrap"
              >
                Why Maintenance Matters
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="relative w-full min-h-[240px] sm:min-h-[320px] lg:min-h-[380px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
              <ResilientImage
                src="/src/assets/images/hero_solar_cleaning_1795947191519.jpg"
                alt="Solar technician cleaning residential rooftop panels with soft telescopic water brush"
                className="w-full h-full lg:h-full object-cover"
                fallbackLabel="Rooftop Solar Panel Cleaning"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-4 sm:p-5">
                <p className="text-xs sm:text-sm font-medium text-white">
                  Deionized soft-brush wash · Zero glass scratching or salt marks
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          <div>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900">
              +18–28%
            </p>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Generation recovery after removing dust &amp; bird droppings
            </p>
          </div>
          <div>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900">
              0 Marks
            </p>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Soft nylon bristles &amp; pH-neutral wash protect anti-reflective glass
            </p>
          </div>
          <div>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900">
              6–8 Visits
            </p>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Scheduled annual cleanings every 12 months with photo proof
            </p>
          </div>
          <div>
            <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900">
              Rs. 999/kW
            </p>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Transparent annual pricing calculated by plant capacity
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function BenefitsSection() {
  return (
    <section id="benefits" className="py-12 sm:py-16 lg:py-20 bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs sm:text-sm font-medium text-amber-700 mb-2">
            Solar Panel Cleaning &amp; Preventive Care
          </p>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            Why Regular Solar Maintenance Protects Your Investment
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Rainwater does not wash away sticky bird droppings, cement dust, or
            industrial soot. Routine professional care safeguards daily power
            output, electrical safety, and module warranties.
          </p>
        </div>

        <div className="mt-8 sm:mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <article className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col sm:flex-row">
            <div className="sm:w-1/2 min-h-[210px] bg-slate-100 shrink-0">
              <ResilientImage
                src="/src/assets/images/clean_panel_surface_1795947191083.jpg"
                alt="Spotless dark blue monocrystalline solar photovoltaic cells gleaming in sunlight"
                className="w-full h-full object-cover"
                fallbackLabel="Spotless Solar Glass Surface"
              />
            </div>
            <div className="p-6 sm:p-7 flex flex-col justify-center">
              <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                01. Eliminate Shading Hotspots &amp; Power Loss
              </h3>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
                Even a single patch of bird droppings creates a localized thermal
                hotspot that reduces current across the entire string and
                accelerates cell degradation. Gentle chemical &amp; soft-water
                washing restores full irradiance absorption.
              </p>
              <p className="mt-4 text-xs font-medium text-slate-500">
                Prevents micro-cracks · Preserves manufacturer warranty
              </p>
            </div>
          </article>

          <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
            <div className="h-44 bg-slate-100">
              <ResilientImage
                src="/src/assets/images/solar_inverter_unit_1795947191526.jpg"
                alt="Clean rooftop solar inverter alongside ACDB and DCDB protection boxes"
                className="w-full h-full object-cover"
                fallbackLabel="Inverter & ACDB/DCDB Care"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  02. Inverter, ACDB &amp; DCDB Care
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Dust buildup inside inverter cooling fins and AC/DC
                  distribution boxes causes thermal derating and breaker trips.
                  Clean enclosures run cooler and last longer.
                </p>
              </div>
              <p className="mt-4 text-xs font-medium text-slate-500">
                Included in Premium &amp; Advance plans
              </p>
            </div>
          </article>

          <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
            <div className="h-44 bg-slate-100">
              <ResilientImage
                src="/src/assets/images/solar_mounting_structure_1795947191657.jpg"
                alt="Anodized aluminum solar mounting structure with stainless steel clamps and bolts"
                className="w-full h-full object-cover"
                fallbackLabel="Mounting Structure Check"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  03. Structure Nut-Bolt &amp; Fault Checks
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Seasonal heat expansion and monsoon winds loosen mid-clamps
                  and anchor fasteners. Periodic torque checks and MC4 fault
                  inspections keep your rooftop plant storm-ready.
                </p>
              </div>
              <p className="mt-4 text-xs font-medium text-slate-500">
                Included in Advance plan · 4 free service visits
              </p>
            </div>
          </article>

          <article className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-center">
            <h3 className="text-lg sm:text-xl font-bold text-slate-900">
              04. Why Hard Borewell Water &amp; Detergents Ruin Panels
            </h3>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
              Washing hot solar glass with untreated tap water leaves calcium
              scaling that permanently fogs light transmission. Household
              detergents strip protective anti-soiling coatings. Our technicians
              schedule early-morning visits with soft nylon brushes and safe
              cleaning solutions to extend panel life beyond 25 years.
            </p>
            <div className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="font-semibold text-slate-900">Morning Window</p>
                <p className="text-slate-600 text-xs mt-0.5">
                  Zero thermal shock to warm glass
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Non-Abrasive Tools</p>
                <p className="text-slate-600 text-xs mt-0.5">
                  Soft microfiber &amp; telescopic brushes
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Higher Net-Metering</p>
                <p className="text-slate-600 text-xs mt-0.5">
                  Maximize monthly DISCOM export credits
                </p>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

interface ApiReviewRow {
  id: number;
  customerName: string;
  location: string;
  plantSizeKw: number;
  packageUsed: string;
  rating: number;
  outcomeMetric: string | null;
  quote: string;
  createdAt: string;
}

const PLAN_OPTIONS = ['Basic Plan', 'Premium Plan', 'Advance Plan'] as const;

function mapApiReview(row: ApiReviewRow): CustomerReview {
  return {
    id: `db-${row.id}`,
    customerName: row.customerName,
    location: row.location,
    plantSizeKw: Number(row.plantSizeKw),
    packageUsed: row.packageUsed,
    rating: Number(row.rating),
    outcomeMetric: row.outcomeMetric || 'Verified Consumer Review',
    quote: row.quote,
  };
}

export function ReviewsSection() {
  const [submittedReviews, setSubmittedReviews] = useState<CustomerReview[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [location, setLocation] = useState('');
  const [plantSizeKw, setPlantSizeKw] = useState('5');
  const [packageUsed, setPackageUsed] =
    useState<(typeof PLAN_OPTIONS)[number]>('Premium Plan');
  const [rating, setRating] = useState(5);
  const [outcomeMetric, setOutcomeMetric] = useState('');
  const [quote, setQuote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/reviews')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.reviews)) return;
        setSubmittedReviews(data.reviews.map(mapApiReview));
      })
      .catch(() => {
        // Fallback to curated reviews when offline
      });
    return () => {
      active = false;
    };
  }, []);

  const allReviews = [...submittedReviews, ...CUSTOMER_REVIEWS];
  const averageRating =
    allReviews.length > 0
      ? (
          allReviews.reduce((acc, rev) => acc + Number(rev.rating || 5), 0) /
          allReviews.length
        ).toFixed(1)
      : '5.0';

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    const parsedKw = Number(plantSizeKw);
    if (customerName.trim().length < 2) {
      setSubmitError('Please enter your name.');
      return;
    }
    if (location.trim().length < 2) {
      setSubmitError('Please enter your city or locality.');
      return;
    }
    if (!Number.isFinite(parsedKw) || parsedKw < 0.5 || parsedKw > 500) {
      setSubmitError('Enter a valid plant size between 0.5 and 500 kW.');
      return;
    }
    if (quote.trim().length < 10) {
      setSubmitError('Please write at least 10 characters about your service experience.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          location: location.trim(),
          plantSizeKw: parsedKw,
          packageUsed,
          rating,
          outcomeMetric: outcomeMetric.trim() || null,
          quote: quote.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not submit your review.');
      }

      if (data?.review) {
        setSubmittedReviews((prev) => [mapApiReview(data.review), ...prev]);
      }
      setCustomerName('');
      setLocation('');
      setPlantSizeKw('5');
      setPackageUsed('Premium Plan');
      setRating(5);
      setOutcomeMetric('');
      setQuote('');
      setIsFormOpen(false);
      setSubmitSuccess('Thank you! Your review has been published below.');
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Unable to submit review.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="reviews" className="py-12 sm:py-16 lg:py-20 bg-white border-t border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-medium text-amber-700 mb-2">
              Verified Rooftop Customers
            </p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Trusted by Solar Plant Owners Across India
            </h2>
            <p className="mt-2 text-sm font-medium text-slate-600 tabular-nums">
              {averageRating} / 5 average rating · 420+ active plants maintained ·{' '}
              {allReviews.length} customer reviews
            </p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsFormOpen((prev) => !prev);
                setSubmitError(null);
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 active:scale-[0.98] text-sm font-semibold text-slate-900 inline-flex items-center gap-2 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
            >
              {isFormOpen ? (
                <>
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>Close Review Form</span>
                </>
              ) : (
                <>
                  <MessageSquarePlus className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  <span>Add Your Review</span>
                </>
              )}
            </button>
          </div>
        </div>

        {submitSuccess && (
          <div
            role="status"
            className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center justify-between gap-3"
          >
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>{submitSuccess}</span>
            </span>
            <button
              type="button"
              onClick={() => setSubmitSuccess(null)}
              className="text-xs font-semibold text-emerald-800 hover:underline min-h-[32px] px-2"
            >
              Dismiss
            </button>
          </div>
        )}

        {isFormOpen && (
          <form
            onSubmit={handleSubmitReview}
            className="mt-6 bg-slate-50 border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  Share Your Solar Cleaning Experience
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Your feedback helps other rooftop owners choose the right care plan.
                </p>
              </div>
              <div className="flex items-center gap-1" role="group" aria-label="Select star rating">
                {[1, 2, 3, 4, 5].map((starValue) => (
                  <button
                    key={starValue}
                    type="button"
                    onClick={() => setRating(starValue)}
                    aria-label={`Rate ${starValue} out of 5 stars`}
                    aria-pressed={rating === starValue}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-amber-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        starValue <= rating
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                ))}
                <span className="ml-1 font-mono tabular-nums text-xs font-semibold text-slate-700">
                  {rating}/5
                </span>
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                {submitError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="rev-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Your Name *
                </label>
                <input
                  id="rev-name"
                  type="text"
                  required
                  maxLength={80}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Suresh Verma"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>

              <div>
                <label htmlFor="rev-location" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  City / Area *
                </label>
                <input
                  id="rev-location"
                  type="text"
                  required
                  maxLength={80}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Indiranagar, Bengaluru"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>

              <div>
                <label htmlFor="rev-kw" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Plant Size (kW) *
                </label>
                <input
                  id="rev-kw"
                  type="number"
                  required
                  min={0.5}
                  max={500}
                  step="0.5"
                  value={plantSizeKw}
                  onChange={(e) => setPlantSizeKw(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Plan Used *
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {PLAN_OPTIONS.map((planOption) => (
                    <button
                      key={planOption}
                      type="button"
                      onClick={() => setPackageUsed(planOption)}
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                        packageUsed === planOption
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {planOption.replace(' Plan', '')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="rev-outcome" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Key Result / Improvement (Optional)
                </label>
                <input
                  id="rev-outcome"
                  type="text"
                  maxLength={80}
                  value={outcomeMetric}
                  onChange={(e) => setOutcomeMetric(e.target.value)}
                  placeholder="e.g. +22% daily units boost after chemical wash"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="rev-quote" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Your Review *
              </label>
              <textarea
                id="rev-quote"
                required
                rows={3}
                minLength={10}
                maxLength={500}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Share how clean your panels look, output recovery, or technician punctuality..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsFormOpen(false);
                  setSubmitError(null);
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-sm font-semibold text-slate-700 whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                {isSubmitting ? 'Publishing Review...' : 'Publish Review'}
              </button>
            </div>
          </form>
        )}

        <div className="mt-8 sm:mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          {allReviews.map((review) => {
            const filledStars = Math.max(1, Math.min(5, Math.round(review.rating)));
            return (
              <article
                key={review.id}
                className="bg-slate-50 border border-slate-200 rounded-2xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex items-center gap-1 text-amber-600"
                      aria-label={`Rated ${review.rating} out of 5`}
                    >
                      {Array.from({ length: 5 }).map((_, index) => (
                        <Star
                          key={index}
                          className={`w-4 h-4 ${
                            index < filledStars
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-slate-300'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-700">
                      {Number(review.rating).toFixed(1)} / 5
                    </span>
                  </div>

                  <p className="mt-3 text-sm font-semibold text-emerald-800">
                    {review.outcomeMetric}
                  </p>

                  <blockquote className="mt-2.5 text-sm text-slate-700 leading-relaxed">
                    &ldquo;{review.quote}&rdquo;
                  </blockquote>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-200">
                  <p className="text-sm font-bold text-slate-900">
                    {review.customerName}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {review.location} · {review.plantSizeKw} kW Plant · {review.packageUsed}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
