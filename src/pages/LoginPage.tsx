import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Lock,
  Moon,
  RefreshCw,
  Sun,
  Wallet,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { ThemeMode } from '../types';

interface LoginPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const SLIDES = [
  {
    subtitle: 'Expense & Subscription Tracker',
    body: 'Most people only discover they have overspent—or got charged for a forgotten subscription—after the money is gone. Sign in to save your real budget data, forecast month-end spend, and stay ahead of every renewal.',
  },
  {
    subtitle: 'Proactive Renewal Warnings',
    body: 'Track monthly and yearly plans with a dedicated burn-rate card. Paisa Tracker flags active subscriptions due within 7 days or overdue so you can pause or budget before auto-debit strikes.',
  },
  {
    subtitle: 'Carry-Over Budget Engine',
    body: 'Unused budget rolls smoothly into the next month, while overspending deducts automatically from the very first month of your records. Edit any past entry and every later month updates instantly.',
  },
  {
    subtitle: 'Live Month-End Forecast',
    body: 'See where your balance is headed using your non-recurring daily pace plus upcoming recurring bills and subscriptions—paired with a daily Safe-to-Spend limit tailored to the days left in the month.',
  },
];

export function LoginPage({ theme, onToggleTheme }: LoginPageProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);

  const activeSlide = SLIDES[slideIndex];

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Sign-in was cancelled. Click the button again whenever you are ready.');
      } else if (code === 'auth/popup-blocked') {
        setError(
          'Your browser blocked the sign-in popup. Please allow popups for this site and try again.'
        );
      } else {
        setError('Could not sign in right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#111424] text-[#1B1F3B] dark:text-[#EEF1F8] flex flex-col">
      {/* Full-Width Layered Pastel Wave Hero (mirroring the split Creative + Login Box reference) */}
      <section
        id="home"
        className="relative overflow-hidden min-h-[min(100svh,820px)] flex flex-col bg-gradient-to-br from-[#EAF0FE] via-[#E5F2FB] to-[#E2F7F3] dark:from-[#161B33] dark:via-[#19203C] dark:to-[#162730]"
      >
        {/* Soft Layered Organic SVG Waves */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full"
          viewBox="0 0 1440 820"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <path
            d="M-80,140 C180,40 420,260 760,150 C1060,55 1260,190 1520,100 L1520,-60 L-80,-60 Z"
            className="fill-[#D7E4FC]/70 dark:fill-[#222B4D]/65"
          />
          <path
            d="M-60,540 C260,410 490,670 860,540 C1140,440 1320,560 1520,470 L1520,860 L-60,860 Z"
            className="fill-[#D2F2EB]/65 dark:fill-[#1A3336]/55"
          />
          <path
            d="M360,820 C540,620 790,680 1030,470 C1230,295 1350,340 1520,250 L1520,860 L360,860 Z"
            className="fill-[#C9E7FB]/55 dark:fill-[#1E2B4A]/55"
          />
          <path
            d="M-100,340 C120,290 290,460 520,390 C700,335 760,120 960,80 C1140,44 1280,120 1520,30 L1520,-40 L-100,-40 Z"
            className="fill-white/40 dark:fill-white/[0.03]"
          />
        </svg>

        {/* Top Bar (Clean 3-Zone Contract) */}
        <header className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 h-20 flex items-center justify-between gap-8">
          <a
            href="#home"
            className="font-display text-xl font-extrabold tracking-tight text-[#1B1F3B] dark:text-[#EEF1F8] whitespace-nowrap shrink-0"
          >
            Paisa Tracker
          </a>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#3F4B8A] dark:text-[#CBD5F2]"
          >
            <a
              href="#home"
              className="hover:text-[#1B1F3B] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#features"
              className="hover:text-[#1B1F3B] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#1B1F3B] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How it works
            </a>
            <a
              href="#security"
              className="hover:text-[#1B1F3B] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Privacy
            </a>
          </nav>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/15 border border-[#C9D6F2]/70 dark:border-white/15 transition-colors whitespace-nowrap shrink-0"
          >
            {theme === 'light' ? (
              <Moon className="w-3.5 h-3.5 text-[#3F4B8A]" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-[#FDE078]" />
            )}
            <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
          </button>
        </header>

        {/* Split Hero Body: Creative Side (Left) + Member Login Box (Right) */}
        <div className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-6 sm:px-10 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Creative Column */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2.5">
              <h1
                className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight leading-[1.03] text-[#1B1F3B] dark:text-[#EEF1F8]"
                style={{ textWrap: 'balance' }}
              >
                Smart Money<span className="text-[#3F4B8A] dark:text-[#96AEF8]">.</span>
              </h1>
              <p className="font-display text-xl sm:text-2xl font-semibold text-[#3F4B8A] dark:text-[#C2CFF8] transition-opacity">
                {activeSlide.subtitle}
              </p>
            </div>

            <p className="text-sm sm:text-[15px] text-[#434D6E] dark:text-[#B9C3E0] max-w-lg leading-relaxed min-h-[72px]">
              {activeSlide.body}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <a
                href="#features"
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-full border-2 border-[#1B1F3B] dark:border-[#96AEF8] text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#1B1F3B] hover:text-white dark:hover:bg-[#96AEF8] dark:hover:text-[#111424] text-xs font-bold tracking-wide transition-colors whitespace-nowrap"
              >
                Learn more
              </a>
            </div>

            {/* Interactive Slide Dots matching the reference */}
            <div className="pt-4 flex items-center gap-2.5" role="tablist" aria-label="Highlights">
              {SLIDES.map((s, idx) => {
                const isActive = idx === slideIndex;
                return (
                  <button
                    key={s.subtitle}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Highlight ${idx + 1}: ${s.subtitle}`}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-2.5 w-2.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F4B8A] ${
                      isActive
                        ? 'bg-[#1B1F3B] dark:bg-[#FDE078] scale-110'
                        : 'border-2 border-[#3F4B8A]/60 dark:border-[#96AEF8]/60 bg-transparent hover:border-[#1B1F3B] dark:hover:border-white'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Right Side: Clean Floating White Member Login Box (Centered) */}
          <div className="lg:col-span-5 flex items-center justify-center">
            <div className="w-full max-w-[360px] min-h-[340px] bg-white/95 dark:bg-[#171B30]/95 backdrop-blur-md border border-[#E2E8F4] dark:border-[#2A3150] rounded-[28px] p-8 sm:p-9 shadow-[0_20px_50px_-20px_rgba(27,31,59,0.16)] dark:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center text-center gap-6">
              <div className="text-center space-y-1.5">
                <h2 className="font-display text-xl font-extrabold tracking-wide text-[#1B1F3B] dark:text-[#EEF1F8]">
                  Member Login
                </h2>
                <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4]">
                  Sign in to enter your data &amp; analyze your budget
                </p>
              </div>

              <div className="w-full space-y-3.5">
                <div className="rounded-xl bg-[#F3F6FC] dark:bg-[#1F2540] border border-[#E2E8F4] dark:border-[#2A3150] px-4 py-3 text-center text-xs font-medium text-[#4A5373] dark:text-[#B9C3E0]">
                  Private Cloud Account · Google Sign-In
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-full bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:hover:bg-[#AABFF9] text-white dark:text-[#111424] text-sm font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#96AEF8] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#171B30]"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                  <span>{loading ? 'Signing in...' : 'Login with Google'}</span>
                  {!loading && <ArrowRight className="w-4 h-4 shrink-0" />}
                </button>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#F9C6C6] bg-[#FFF1F1] dark:border-red-900/60 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-[#7F1D1D] dark:text-[#F9A2A2] text-center"
                  >
                    {error}
                  </div>
                )}
              </div>

              <div className="w-full pt-4 border-t border-[#EDF1FA] dark:border-[#262E4C] flex items-center justify-center gap-2 text-[11px] text-[#5C6480] dark:text-[#9CA5C4]">
                <Lock className="w-3.5 h-3.5 text-[#3F4B8A] dark:text-[#96AEF8] shrink-0" />
                <span>Saved privately per user · Syncs everywhere</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section
        id="features"
        className="w-full max-w-6xl mx-auto px-6 sm:px-10 py-16 space-y-8"
      >
        <div className="max-w-xl">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1B1F3B] dark:text-[#EEF1F8]">
            Built to warn you early
          </h2>
          <p className="text-sm text-[#5C6480] dark:text-[#9CA5C4] mt-2">
            Every budget alert, renewal reminder, and forecast recalculates automatically from your saved records.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden">
            <div className="bg-[#E8EFFC] dark:bg-[#232A46] px-5 py-2.5 text-xs font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              Renewal Alerts
            </div>
            <div className="p-5 space-y-2">
              <BellRing className="w-5 h-5 text-[#3F4B8A] dark:text-[#96AEF8]" />
              <p className="text-sm font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
                Catch forgotten subscriptions
              </p>
              <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] leading-relaxed">
                Track monthly burn across Monthly and Yearly plans, highlight upcoming renewals due within 7 days, pause plans, or log paid renewals in one click.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden">
            <div className="bg-[#E2F8F3] dark:bg-[#1E3130] px-5 py-2.5 text-xs font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              Carry-Over Budgets
            </div>
            <div className="p-5 space-y-2">
              <RefreshCw className="w-5 h-5 text-[#258068] dark:text-[#7CE0D3]" />
              <p className="text-sm font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
                Every past edit recalculates forward
              </p>
              <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] leading-relaxed">
                Unspent money carries over to the next month while overspending deducts automatically—paired with 80% warning and 100% exceeded alerts.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden">
            <div className="bg-[#FFF7D6] dark:bg-[#332E1C] px-5 py-2.5 text-xs font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              Month-End Forecast
            </div>
            <div className="p-5 space-y-2">
              <BarChart3 className="w-5 h-5 text-[#9C780B] dark:text-[#FDE078]" />
              <p className="text-sm font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
                Transparent spending projection
              </p>
              <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] leading-relaxed">
                Combines your daily variable spending pace with recurring bills and subscriptions, plus a live Safe-to-Spend daily limit.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="w-full max-w-6xl mx-auto px-6 sm:px-10 pb-16 space-y-6"
      >
        <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#1B1F3B] dark:text-[#EEF1F8]">
          Three simple steps
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] space-y-2">
            <Lock className="w-4 h-4 text-[#3F4B8A] dark:text-[#96AEF8]" />
            <h3 className="text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              01. Sign in privately
            </h3>
            <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] leading-relaxed">
              Log in with Google to create your isolated account database.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] space-y-2">
            <Wallet className="w-4 h-4 text-[#258068] dark:text-[#7CE0D3]" />
            <h3 className="text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              02. Enter your budget &amp; data
            </h3>
            <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] leading-relaxed">
              Add income, expenses, subscriptions, or import a CSV spreadsheet in seconds.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] space-y-2">
            <BarChart3 className="w-4 h-4 text-[#9C780B] dark:text-[#FDE078]" />
            <h3 className="text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              03. View your live analysis
            </h3>
            <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] leading-relaxed">
              Review Pastel charts, insights, forecasts, and carry-over ledgers anytime.
            </p>
          </div>
        </div>
      </section>

      {/* Privacy Note */}
      <footer
        id="security"
        className="border-t border-[#E2E8F4] dark:border-[#2A3150] bg-white dark:bg-[#171B30]"
      >
        <div className="max-w-6xl mx-auto px-6 sm:px-10 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#5C6480] dark:text-[#9CA5C4]">
          <span>Paisa Tracker · Personal Expense &amp; Subscription Tracker</span>
          <span>Every user’s budgets and transactions are strictly private to their signed-in account.</span>
        </div>
      </footer>
    </div>
  );
}
