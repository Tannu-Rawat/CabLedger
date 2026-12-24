import { ArrowLeft, WifiOff, Cloud } from 'lucide-react';

interface TopHeaderProps {
  title: string;
  subtitle?: string;
  logoUrl?: string;
  isOnline: boolean;
  isLocalMode: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}

export function TopHeader({
  title,
  subtitle,
  logoUrl,
  isOnline,
  isLocalMode,
  onBack,
  rightAction,
}: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#0f2744] text-white shadow-sm safe-top">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white active:bg-white/20"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <img
              src={logoUrl || '/icons/logo.png'}
              alt="Vikram Easy Cabs"
              className="h-9 w-9 shrink-0 rounded-xl border border-white/20 bg-white object-cover"
            />
          )}
          <div className="min-w-0">
            <h1 className="truncate font-display text-[15px] font-bold leading-tight tracking-tight text-white">
              {title}
            </h1>
            {subtitle && (
              <p className="truncate text-[11px] font-medium text-blue-200/90 leading-tight mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!isOnline && (
            <span
              title="You are offline"
              className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-1 text-[10px] font-semibold text-amber-200 border border-amber-400/30"
            >
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          )}
          {isOnline && isLocalMode && (
            <span
              title="Saving locally on this device until Firebase is connected"
              className="hidden sm:inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[10px] font-semibold text-blue-100"
            >
              <Cloud className="h-3 w-3" />
              Local Mode
            </span>
          )}
          {rightAction}
        </div>
      </div>
    </header>
  );
}
