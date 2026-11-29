import { ClipboardList, Home, Sparkles, Sun } from 'lucide-react';

export type AppView = 'home' | 'bookings' | 'partner' | 'admin';

interface NavbarProps {
  activeView: AppView;
  onNavigateHomeSection: (sectionId: string) => void;
  onSelectView: (view: AppView) => void;
  onStartBooking: () => void;
}

export function Navbar({
  activeView,
  onNavigateHomeSection,
  onSelectView,
  onStartBooking,
}: NavbarProps) {
  return (
    <header className="relative md:sticky md:top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigateHomeSection('top')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 rounded-lg"
        >
          <span className="w-8 h-8 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
            <Sun className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Smart Solar Solution
          </span>
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onNavigateHomeSection('benefits')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-2"
          >
            Benefits
          </button>
          <button
            type="button"
            onClick={() => onNavigateHomeSection('packages')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-2"
          >
            Packages
          </button>
          <button
            type="button"
            onClick={() => onSelectView('bookings')}
            className={`transition-colors whitespace-nowrap shrink-0 py-2 ${
              activeView === 'bookings'
                ? 'text-slate-900 font-semibold underline underline-offset-4'
                : 'hover:text-slate-900 hover:underline underline-offset-4'
            }`}
          >
            My Bookings
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onStartBooking}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
          >
            Book Service
          </button>
        </div>
      </div>
    </header>
  );
}

interface MobileBottomNavProps {
  activeView: AppView;
  onNavigateHomeSection: (sectionId: string) => void;
  onSelectView: (view: AppView) => void;
}

export function MobileBottomNav({
  activeView,
  onNavigateHomeSection,
  onSelectView,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-[60px] bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3 items-center px-2"
    >
      <button
        type="button"
        onClick={() => onNavigateHomeSection('top')}
        className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium transition-colors ${
          activeView === 'home' ? 'text-slate-900 font-semibold' : 'text-slate-500'
        }`}
      >
        <Home className="w-5 h-5 mb-0.5" aria-hidden="true" />
        <span className="whitespace-nowrap">Home</span>
      </button>
      <button
        type="button"
        onClick={() => onNavigateHomeSection('packages')}
        className="flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium text-slate-600 hover:text-slate-900 transition-colors"
      >
        <Sparkles className="w-5 h-5 mb-0.5" aria-hidden="true" />
        <span className="whitespace-nowrap">Plans</span>
      </button>
      <button
        type="button"
        onClick={() => onSelectView('bookings')}
        className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium transition-colors ${
          activeView === 'bookings' ? 'text-amber-700 font-semibold' : 'text-slate-600'
        }`}
      >
        <ClipboardList className="w-5 h-5 mb-0.5" aria-hidden="true" />
        <span className="whitespace-nowrap">Bookings</span>
      </button>
    </nav>
  );
}
