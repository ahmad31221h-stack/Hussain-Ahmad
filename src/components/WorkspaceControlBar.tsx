import { Maximize2, MessageSquare, Minimize2, Moon, Sun } from 'lucide-react';

interface WorkspaceControlBarProps {
  theme: 'light' | 'dark';
  isFullscreen: boolean;
  hasAlerts: boolean;
  onSetTheme: (mode: 'light' | 'dark') => void;
  onEnterFullscreen: () => void;
  onExitFullscreen: () => void;
  onOpenAlerts: () => void;
}

export function WorkspaceControlBar({
  theme,
  isFullscreen,
  hasAlerts,
  onSetTheme,
  onEnterFullscreen,
  onExitFullscreen,
  onOpenAlerts,
}: WorkspaceControlBarProps) {
  const isDark = theme === 'dark';

  const btnBase =
    'flex-1 h-8 rounded-lg flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70';

  return (
    <div
      role="toolbar"
      aria-label="Display and workspace controls"
      className="w-full p-1 rounded-xl bg-white/10 border border-white/15 flex items-center justify-between gap-1"
    >
      {/* Light Mode */}
      <button
        type="button"
        onClick={() => onSetTheme('light')}
        title="Light Mode"
        aria-label="Switch to light mode"
        aria-pressed={!isDark}
        className={`${btnBase} ${
          !isDark
            ? 'bg-white/25 text-amber-300 shadow-sm'
            : 'text-blue-100/80 hover:text-white hover:bg-white/10'
        }`}
      >
        <Sun className="w-4 h-4" />
      </button>

      {/* Dark Mode */}
      <button
        type="button"
        onClick={() => onSetTheme('dark')}
        title="Dark Mode"
        aria-label="Switch to dark mode"
        aria-pressed={isDark}
        className={`${btnBase} ${
          isDark
            ? 'bg-white/20 text-amber-300 shadow-sm'
            : 'text-blue-100/80 hover:text-white hover:bg-white/10'
        }`}
      >
        <Moon className="w-4 h-4" />
      </button>

      {/* Enter Fullscreen */}
      <button
        type="button"
        onClick={onEnterFullscreen}
        title="Enter Fullscreen"
        aria-label="Enter fullscreen mode"
        aria-pressed={isFullscreen}
        className={`${btnBase} ${
          isFullscreen
            ? 'bg-white/20 text-sky-200 shadow-sm'
            : 'text-blue-100/80 hover:text-white hover:bg-white/10'
        }`}
      >
        <Maximize2 className="w-4 h-4" />
      </button>

      {/* Exit Fullscreen */}
      <button
        type="button"
        onClick={onExitFullscreen}
        title="Exit Fullscreen"
        aria-label="Exit fullscreen mode"
        className={`${btnBase} text-blue-100/80 hover:text-white hover:bg-white/10`}
      >
        <Minimize2 className="w-4 h-4" />
      </button>

      {/* Quick Alerts / Messages */}
      <button
        type="button"
        onClick={onOpenAlerts}
        title="Operational Alerts"
        aria-label="Open operational alerts"
        className={`${btnBase} relative text-blue-100/80 hover:text-white hover:bg-white/10`}
      >
        <MessageSquare className="w-4 h-4" />
        {hasAlerts && (
          <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
        )}
      </button>
    </div>
  );
}
