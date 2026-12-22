import React, { useState } from 'react';
import {
  Bell,
  Calendar,
  Download,
  HelpCircle,
  History,
  Home,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Route,
  ScanSearch,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type { HealthResponse, NavRoute, ThemeMode } from '../types';

interface LayoutProps {
  route: NavRoute;
  onNavigate: (route: NavRoute) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  health: HealthResponse | null;
  activeSessionTitle?: string;
  gapCount: number;
  onExport?: () => void;
  children: React.ReactNode;
}

const MENU_ITEMS: Array<{ id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'analyse', label: 'Analyse', icon: ScanSearch },
  { id: 'roadmap', label: 'Learning Roadmap', icon: Route },
  { id: 'quiz', label: 'Quiz', icon: HelpCircle },
  { id: 'history', label: 'History', icon: History },
];

export const Layout: React.FC<LayoutProps> = ({
  route,
  onNavigate,
  collapsed,
  onToggleCollapse,
  theme,
  onToggleTheme,
  health,
  activeSessionTitle,
  gapCount,
  onExport,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isDarkActive =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const handleNav = (id: NavRoute) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const monthLabel = new Date().toLocaleDateString(undefined, { month: 'short', year: 'numeric' });

  const renderBrand = (isCompact: boolean) => (
    <button
      type="button"
      onClick={() => handleNav('home')}
      className={`flex items-center gap-2.5 text-left ${isCompact ? 'justify-center' : ''}`}
      aria-label="TermGap Home"
    >
      <div className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.12] flex items-center justify-center shrink-0">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 6h16M11 6v12" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="17" cy="16" r="3" stroke="#FDE047" strokeWidth="2" />
        </svg>
      </div>
      {!isCompact && (
        <div className="min-w-0">
          <div className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white leading-none">
            TermGap
          </div>
          <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
            Discover what you don&apos;t know
          </div>
        </div>
      )}
    </button>
  );

  const renderNavItem = (
    id: NavRoute,
    label: string,
    Icon: React.ComponentType<{ className?: string }>,
    isCompact: boolean
  ) => {
    const active = route === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => handleNav(id)}
        title={isCompact ? label : undefined}
        className={`w-full flex items-center gap-3 rounded-full px-3.5 py-2.5 text-[13px] font-medium transition-all ${
          isCompact ? 'justify-center px-0' : ''
        } ${
          active
            ? 'bg-yellow-300/15 text-zinc-950 border border-yellow-400/60 dark:bg-yellow-300/[0.09] dark:text-yellow-300 dark:border-yellow-300/40 dark:shadow-yellow-soft'
            : 'text-zinc-600 dark:text-zinc-400 border border-transparent hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.04]'
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        {!isCompact && (
          <>
            <span className="truncate flex-1 text-left">{label}</span>
            {id === 'roadmap' && gapCount > 0 && (
              <span
                className={`text-[11px] tabular-nums px-2 py-0.5 rounded-full font-semibold ${
                  active
                    ? 'bg-yellow-300 text-zinc-950'
                    : 'bg-zinc-200 dark:bg-white/[0.09] text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {gapCount}
              </span>
            )}
          </>
        )}
      </button>
    );
  };

  const statusPill = health ? (
    health.mode === 'openai' ? (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        OpenAI Live
      </span>
    ) : health.mode === 'groq' ? (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
        Groq Live
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-yellow-400/15 text-amber-800 dark:text-yellow-300 border border-yellow-400/30">
        <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" />
        Demo Mode
      </span>
    )
  ) : (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-zinc-200/70 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 border border-zinc-300 dark:border-white/[0.08]">
      <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
      Offline
    </span>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F5F0] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      {/* Subtle ambient background glow in dark mode */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 hidden dark:block opacity-60"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 40% 35% at 75% 8%, rgba(250, 204, 21, 0.05), transparent 70%), radial-gradient(ellipse 35% 30% at 12% 85%, rgba(250, 204, 21, 0.04), transparent 70%)',
        }}
      />

      {/* Desktop Sidebar */}
      <aside
        className={`relative z-20 hidden md:flex flex-col border-r border-zinc-200/90 dark:border-white/[0.06] bg-white/95 dark:bg-[#111113] sticky top-0 h-screen transition-[width] duration-200 shrink-0 ${
          collapsed ? 'w-[74px]' : 'w-[238px]'
        }`}
      >
        <div
          className={`h-16 px-4 flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {renderBrand(collapsed)}
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="text-zinc-400 hover:text-zinc-900 dark:hover:text-yellow-300 transition-colors p-1 rounded-lg"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-3 pt-2 flex flex-col">
          {!collapsed && (
            <p className="px-3 mb-2 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              Menu
            </p>
          )}
          <nav className="space-y-1.5">
            {MENU_ITEMS.map(({ id, label, icon }) => renderNavItem(id, label, icon, collapsed))}
          </nav>

          <div className="mt-auto pt-6 pb-3 space-y-2">
            {!collapsed && (
              <p className="px-3 mb-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                Other
              </p>
            )}
            {renderNavItem('settings', 'Settings', Settings, collapsed)}

            {collapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="w-full flex items-center justify-center py-2 rounded-full text-zinc-400 hover:text-yellow-300 transition-colors"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            {!collapsed && (
              <button
                type="button"
                onClick={() => handleNav('settings')}
                className="w-full mt-2 rounded-2xl border border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50 dark:bg-[#17171B] px-3.5 py-2.5 text-left hover:border-yellow-300/35 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Engine</span>
                  {statusPill}
                </div>
                <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate mt-1.5">
                  {health ? health.model : 'backend offline'}
                </p>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-white dark:bg-[#111113] border-r border-zinc-200 dark:border-white/[0.08] h-full flex flex-col">
            <div className="h-16 px-4 border-b border-zinc-200 dark:border-white/[0.06] flex items-center justify-between">
              {renderBrand(false)}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="btn-ghost p-1"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1.5">
              {MENU_ITEMS.map(({ id, label, icon }) => renderNavItem(id, label, icon, false))}
              <div className="pt-4 mt-4 border-t border-zinc-200 dark:border-white/[0.06]">
                {renderNavItem('settings', 'Settings', Settings, false)}
              </div>
            </nav>
            <div className="p-4 border-t border-zinc-200 dark:border-white/[0.06]">{statusPill}</div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Sleek Pill Top Bar */}
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-7 flex items-center justify-between gap-4 bg-[#F6F5F0]/85 dark:bg-[#09090B]/80 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden circle-icon-btn"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            {activeSessionTitle && route !== 'home' ? (
              <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 truncate">
                <span className="px-2.5 py-1 rounded-full bg-zinc-200/70 dark:bg-white/[0.06] border border-zinc-300/60 dark:border-white/[0.08] font-medium text-zinc-700 dark:text-zinc-200 truncate max-w-[260px]">
                  {activeSessionTitle}
                </span>
              </div>
            ) : (
              <div className="hidden sm:block">{statusPill}</div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden lg:inline-flex items-center gap-2 rounded-full border border-zinc-200 dark:border-white/[0.09] bg-white dark:bg-[#151518] px-3.5 py-1.5 text-xs text-zinc-600 dark:text-zinc-300">
              <Calendar className="w-3.5 h-3.5 text-zinc-400" />
              <span>{monthLabel}</span>
            </div>

            {onExport && (
              <button
                type="button"
                onClick={onExport}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-white/[0.09] bg-white dark:bg-[#18181B] px-3.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-yellow-300/40 dark:hover:text-yellow-300 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export report
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNav('analyse')}
              className="circle-icon-btn"
              title="New Analysis"
              aria-label="Analyse new content"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleNav('settings')}
              className="circle-icon-btn hidden sm:flex"
              title="Settings"
              aria-label="Open Settings"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleNav('roadmap')}
              className="circle-icon-btn relative"
              title={`${gapCount} knowledge gap(s)`}
              aria-label="View learning gaps"
            >
              <Bell className="w-4 h-4" />
              {gapCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-yellow-300 text-zinc-950 text-[10px] font-bold flex items-center justify-center leading-none">
                  {gapCount > 9 ? '9+' : gapCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="circle-icon-btn"
              aria-label="Toggle color theme"
              title={`Switch to ${isDarkActive ? 'light' : 'dark'} theme`}
            >
              {isDarkActive ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-7 pt-2 pb-10 animate-fade-up">
          {children}
        </main>
      </div>
    </div>
  );
};
