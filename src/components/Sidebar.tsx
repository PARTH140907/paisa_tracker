import {
  ArrowLeftRight,
  LayoutDashboard,
  Moon,
  PieChart,
  Repeat,
  Settings,
  Sun,
} from 'lucide-react';
import { NavTab, ThemeMode } from '../types';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  alertCount: number;
  subscriptionAlertCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', shortLabel: 'Ledger', icon: ArrowLeftRight },
  { id: 'subscriptions', label: 'Subscriptions', shortLabel: 'Renewals', icon: Repeat },
  { id: 'budgets', label: 'Budgets', shortLabel: 'Budgets', icon: PieChart },
  { id: 'settings', label: 'Data & Settings', shortLabel: 'Settings', icon: Settings },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  alertCount,
  subscriptionAlertCount,
  theme,
  onToggleTheme,
}: SidebarProps) {
  return (
    <>
      {/* Desktop Crisp White Sidebar with Soft Pastel Header Accent */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white dark:bg-[#171B30] text-[#1B1F3B] dark:text-[#EEF1F8] px-4 py-6 border-r border-[#E2E8F4] dark:border-[#2A3150]">
        <div className="px-2 mb-9">
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F4B8A] rounded-lg"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B1F3B] dark:bg-[#96AEF8] text-white dark:text-[#111424] shrink-0">
              <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M2.5 11.5L6.2 7.8L9.2 10.4L13.5 4.5"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="13.5" cy="4.5" r="1.6" fill="#FDE078" />
              </svg>
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#1B1F3B] dark:text-[#EEF1F8] whitespace-nowrap">
              Paisa Tracker
            </span>
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const count =
              item.id === 'subscriptions'
                ? subscriptionAlertCount
                : item.id === 'budgets'
                ? alertCount
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F4B8A] ${
                  isActive
                    ? 'bg-[#E8EFFC] text-[#1B1F3B] font-semibold dark:bg-[#272F50] dark:text-[#EEF1F8]'
                    : 'text-[#5C6480] hover:text-[#1B1F3B] hover:bg-[#F3F6FC] dark:text-[#9CA5C4] dark:hover:text-[#EEF1F8] dark:hover:bg-[#222844]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#3F4B8A] dark:text-[#96AEF8]' : 'text-[#818AA8] dark:text-[#7E88A8]'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {count > 0 && (
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      isActive
                        ? 'text-[#3F4B8A] dark:text-[#FDE078]'
                        : 'text-[#B45353] dark:text-[#F9A2A2]'
                    }`}
                    aria-label={`${count} alerts`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-[#E2E8F4] dark:border-[#2A3150] space-y-3">
          <div className="px-3 py-2.5 rounded-xl bg-[#F3F6FC] dark:bg-[#1F2540] flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">Pastel</span>
            <span className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-3 h-3 rounded-sm bg-[#96AEF8]" />
              <span className="w-3 h-3 rounded-sm bg-[#7CE0D3]" />
              <span className="w-3 h-3 rounded-sm bg-[#87D9FA]" />
              <span className="w-3 h-3 rounded-sm bg-[#FDE078]" />
              <span className="w-3 h-3 rounded-sm bg-[#F9A2A2]" />
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-[#5C6480] hover:text-[#1B1F3B] hover:bg-[#F3F6FC] dark:text-[#9CA5C4] dark:hover:text-[#EEF1F8] dark:hover:bg-[#222844] transition-colors"
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              {theme === 'light' ? (
                <Moon className="w-4 h-4 text-[#3F4B8A]" />
              ) : (
                <Sun className="w-4 h-4 text-[#FDE078]" />
              )}
              <span>{theme === 'light' ? 'Dark theme' : 'Light theme'}</span>
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[60px] bg-white/95 dark:bg-[#171B30]/95 backdrop-blur-sm border-t border-[#E2E8F4] dark:border-[#2A3150] grid grid-cols-5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const count =
            item.id === 'subscriptions'
              ? subscriptionAlertCount
              : item.id === 'budgets'
              ? alertCount
              : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3F4B8A] ${
                isActive
                  ? 'text-[#1B1F3B] dark:text-[#96AEF8]'
                  : 'text-[#6A7290] dark:text-[#8E98B8]'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="whitespace-nowrap truncate max-w-[68px]">{item.shortLabel}</span>
              {count > 0 && <span className="sr-only">{count} active alerts</span>}
              {count > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-[calc(50%-18px)] font-mono text-[10px] leading-none font-semibold text-[#B45353] dark:text-[#F9A2A2] tabular-nums"
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
