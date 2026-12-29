import { useState, type ReactNode } from 'react';
import {
  CalendarDays,
  Landmark,
  LayoutGrid,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Plus,
  Settings,
  Sun,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { AppView, UserProfile } from '../types';

const SIDEBAR_STORAGE_KEY = 'clearflow_sidebar_collapsed';

function readInitialCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onQuickLog: () => void;
  onOpenSettings: () => void;
  profile: UserProfile | null;
  userEmail: string;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppView; label: string; shortLabel: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: LayoutGrid },
  { id: 'daily', label: 'Daily Log', shortLabel: 'Daily', icon: CalendarDays },
  { id: 'accounts', label: 'Bank Accounts', shortLabel: 'Banks', icon: Landmark },
  { id: 'charts', label: 'Spending Charts', shortLabel: 'Charts', icon: PieChart },
];

export function AppShell({
  activeView,
  onNavigate,
  onQuickLog,
  onOpenSettings,
  profile,
  userEmail,
  children,
}: AppShellProps) {
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState<boolean>(readInitialCollapsed);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage write errors in restricted contexts
      }
      return next;
    });
  };

  const displayName = profile?.displayName || userEmail.split('@')[0] || 'Account';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col md:flex-row">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:shrink-0 md:fixed md:inset-y-0 md:left-0 bg-surface border-r border-line z-30 transition-[width] duration-200 ease-out overflow-hidden ${
          collapsed ? 'md:w-[72px]' : 'md:w-[248px]'
        }`}
      >
        <div
          className={`h-16 flex items-center border-b border-line ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4 gap-2'
          }`}
        >
          {!collapsed && (
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap pl-2 cursor-pointer"
            >
              Clearflow
            </button>
          )}
          <div className="flex items-center gap-1 shrink-0">
            {!collapsed && (
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-ink transition-colors cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-ink transition-colors cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-[18px] h-[18px]" />
              ) : (
                <PanelLeftClose className="w-[18px] h-[18px]" />
              )}
            </button>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                title={collapsed ? item.label : undefined}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`w-full h-11 rounded-lg flex items-center text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                } ${
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-secondary hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-ink'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                {!collapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className={`border-t border-line ${collapsed ? 'p-3 flex flex-col items-center gap-2' : 'p-3 pb-4'}`}>
          {collapsed && (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-10 h-10 rounded-lg flex items-center justify-center text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-ink transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={`${displayName} · Settings`}
            title={collapsed ? `${displayName} · ${profile?.currency ?? 'USD'} · Settings` : undefined}
            className={`rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center transition-colors cursor-pointer ${
              collapsed
                ? 'w-10 h-10 justify-center p-0'
                : 'w-full min-h-[52px] px-3 py-2 gap-3 text-left'
            }`}
          >
            <div className="w-9 h-9 rounded-full bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center shrink-0">
              {initials || 'U'}
            </div>
            {!collapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-ink truncate">{displayName}</div>
                  <div className="text-xs text-ink-muted truncate">{profile?.currency ?? 'USD'} · Settings</div>
                </div>
                <Settings className="w-4 h-4 text-ink-muted shrink-0" />
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Compact Sticky Header (52px) */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] bg-surface/95 backdrop-blur-md border-b border-line px-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="font-display text-base font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
        >
          Clearflow
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onQuickLog}
            aria-label="Log transaction"
            className="h-9 px-3 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Log</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Account settings"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      {/* Main Content Area with generous bottom breathing room */}
      <main
        className={`flex-1 min-w-0 pb-28 md:pb-14 transition-[padding] duration-200 ease-out ${
          collapsed ? 'md:pl-[72px]' : 'md:pl-[248px]'
        }`}
      >
        <div className="max-w-[1200px] mx-auto px-4 pt-6 pb-4 sm:px-6 md:px-8 md:pt-8 md:pb-6">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar (60px + safe area) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-line pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-accent' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.3 : 1.75} />
                <span className="text-[11px] font-medium leading-none">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
