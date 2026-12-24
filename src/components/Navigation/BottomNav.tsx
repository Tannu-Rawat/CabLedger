import { LayoutDashboard, PlusCircle, History, Settings } from 'lucide-react';
import type { AppTab } from '../../types';

interface BottomNavProps {
  activeTab: AppTab;
  onSelect: (tab: AppTab) => void;
}

const ITEMS: Array<{ id: AppTab; label: string; icon: typeof LayoutDashboard; prominent?: boolean }> = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'create', label: 'New Bill', icon: PlusCircle, prominent: true },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function BottomNav({ activeTab, onSelect }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md shadow-[0_-4px_16px_rgba(15,23,42,0.06)] safe-bottom-nav"
    >
      <div className="mx-auto grid max-w-2xl grid-cols-4">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              id={`nav-tab-${item.id}`}
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 transition-colors active:bg-slate-100 ${
                isActive ? 'text-[#0f2744]' : 'text-slate-500'
              }`}
            >
              {item.prominent ? (
                <span
                  className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
                    isActive
                      ? 'bg-[#2563eb] text-white shadow-sm'
                      : 'bg-[#0f2744] text-white'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" strokeWidth={2.2} />
                </span>
              ) : (
                <span className="relative flex h-7 w-10 items-center justify-center">
                  {isActive && (
                    <span className="absolute inset-0 rounded-full bg-blue-50" />
                  )}
                  <Icon
                    className={`relative h-[21px] w-[21px] ${
                      isActive ? 'text-[#2563eb]' : 'text-slate-500'
                    }`}
                    strokeWidth={isActive ? 2.3 : 1.9}
                  />
                </span>
              )}
              <span
                className={`text-[11px] leading-none tracking-tight ${
                  isActive ? 'font-bold text-[#0f2744]' : 'font-medium text-slate-500'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
