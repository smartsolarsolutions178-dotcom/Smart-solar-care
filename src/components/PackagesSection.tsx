import { Check, Minus, Plus } from 'lucide-react';
import {
  formatInr,
  type PackageId,
  SOLAR_PACKAGES,
} from '../data/solarData.ts';

interface PackagesSectionProps {
  plantCapacityKw: number;
  onChangeCapacity: (kw: number) => void;
  onSelectPackage: (packageId: PackageId) => void;
}

const PRESET_CAPACITIES = [3, 5, 8, 10, 15];

export function PackagesSection({
  plantCapacityKw,
  onChangeCapacity,
  onSelectPackage,
}: PackagesSectionProps) {
  const safeCapacity =
    Number.isFinite(plantCapacityKw) && plantCapacityKw > 0 ? plantCapacityKw : 1;

  const handleInputChange = (value: string) => {
    const parsed = parseFloat(value);
    if (Number.isNaN(parsed)) {
      onChangeCapacity(0);
      return;
    }
    onChangeCapacity(Math.min(500, Math.max(0, parsed)));
  };

  return (
    <section id="packages" className="py-12 sm:py-16 lg:py-20 bg-white border-t border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs sm:text-sm font-medium text-amber-700 mb-2">
              Annual Solar Maintenance Plans
            </p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Enter Your Plant Capacity for Instant Annual Pricing
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600">
              All 3 plans automatically calculate your 12-month total based on
              your rooftop capacity in kilowatts (kW).
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 w-full lg:w-auto lg:min-w-[380px]">
            <label
              htmlFor="plant-capacity-calc"
              className="block text-xs font-semibold text-slate-700 mb-2"
            >
              Your Solar Plant Capacity (kW)
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease plant capacity by 1 kW"
                onClick={() => onChangeCapacity(Math.max(1, Math.round((safeCapacity - 1) * 10) / 10))}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-800 transition-colors"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <div className="relative flex-1">
                <input
                  id="plant-capacity-calc"
                  type="number"
                  min={1}
                  max={500}
                  step="0.5"
                  value={plantCapacityKw || ''}
                  onChange={(e) => handleInputChange(e.target.value)}
                  onBlur={() => {
                    if (!plantCapacityKw || plantCapacityKw < 1) {
                      onChangeCapacity(1);
                    }
                  }}
                  className="w-full min-h-[44px] pl-3.5 pr-12 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600 focus:border-amber-600"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                  kW
                </span>
              </div>
              <button
                type="button"
                aria-label="Increase plant capacity by 1 kW"
                onClick={() => onChangeCapacity(Math.min(500, Math.round((safeCapacity + 1) * 10) / 10))}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-800 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {PRESET_CAPACITIES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeCapacity(preset)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold tabular-nums transition-colors whitespace-nowrap ${
                    safeCapacity === preset
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {preset} kW
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 sm:mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {SOLAR_PACKAGES.map((pkg) => {
            const totalPrice = Math.round(safeCapacity * pkg.ratePerKw);
            const isFeatured = Boolean(pkg.featured);

            return (
              <article
                key={pkg.id}
                className={`rounded-2xl border p-6 sm:p-7 flex flex-col justify-between transition-colors ${
                  isFeatured
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-900 border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xl font-bold tracking-tight">
                      {pkg.name}
                    </h3>
                    <span
                      className={`text-xs font-medium tabular-nums ${
                        isFeatured ? 'text-amber-300' : 'text-amber-700'
                      }`}
                    >
                      {pkg.cleaningsPerYear} cleanings / {pkg.durationMonths} months
                    </span>
                  </div>

                  <p
                    className={`mt-2 text-sm leading-relaxed ${
                      isFeatured ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {pkg.summary}
                  </p>

                  <div
                    className={`mt-5 pt-5 border-t ${
                      isFeatured ? 'border-slate-800' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <span className="font-mono tabular-nums text-xs font-medium opacity-80">
                          Rs. {formatInr(pkg.ratePerKw)} / kW
                        </span>
                        <p className="font-mono tabular-nums text-3xl font-extrabold mt-1">
                          Rs. {formatInr(totalPrice)}
                        </p>
                      </div>
                      <span
                        className={`text-xs tabular-nums ${
                          isFeatured ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        for {safeCapacity} kW / yr
                      </span>
                    </div>
                  </div>

                  <ul className="mt-5 space-y-2.5">
                    {pkg.includes.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm leading-snug"
                      >
                        <Check
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            isFeatured ? 'text-amber-400' : 'text-emerald-700'
                          }`}
                          aria-hidden="true"
                        />
                        <span className={isFeatured ? 'text-slate-200' : 'text-slate-700'}>
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {pkg.footnote && (
                    <p
                      className={`mt-4 text-xs ${
                        isFeatured ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      Note: {pkg.footnote}
                    </p>
                  )}
                </div>

                <div className="mt-7">
                  <button
                    type="button"
                    onClick={() => onSelectPackage(pkg.id)}
                    className={`w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                      isFeatured
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    Select {pkg.name} Plan
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
