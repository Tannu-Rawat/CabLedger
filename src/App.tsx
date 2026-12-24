import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, WifiOff } from 'lucide-react';
import type { AppTab, AuthUser, Bill, BusinessSettings, Vehicle } from './types';
import { signOutOwner, subscribeAuthState } from './services/authService';
import {
  deleteVehicle,
  fetchBusinessSettings,
  fetchVehicles,
  saveBusinessSettings,
  upsertVehicle,
} from './services/settingsService';
import {
  cancelBill,
  deleteDraftBill,
  fetchAllBills,
  fetchNextBillNumberPreview,
  saveBill,
  sortBillsNewestFirst,
} from './services/billService';
import { DEFAULT_BUSINESS_SETTINGS } from './services/localStore';
import { computeDashboardStats } from './utils/calculations';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePwaInstall } from './hooks/usePwaInstall';
import { TopHeader } from './components/Navigation/TopHeader';
import { BottomNav } from './components/Navigation/BottomNav';
import { Toast, type ToastMessage, type ToastType } from './components/Common/Toast';
import { InvoicePreviewModal } from './components/Invoice/InvoicePreviewModal';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { CreateBill } from './pages/CreateBill';
import { BillHistory } from './pages/BillHistory';
import { BillDetails } from './pages/BillDetails';
import { Settings } from './pages/Settings';

function getInitialTab(): AppTab {
  if (typeof window === 'undefined') return 'dashboard';
  const tab = new URLSearchParams(window.location.search).get('tab');
  if (tab === 'create' || tab === 'history' || tab === 'settings') return tab;
  return 'dashboard';
}

export default function App() {
  const isOnline = useOnlineStatus();
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>(getInitialTab);
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_BUSINESS_SETTINGS);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [nextBillNumber, setNextBillNumber] = useState('VEC-001');
  const [loadingData, setLoadingData] = useState(true);

  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [quickPreviewBill, setQuickPreviewBill] = useState<Bill | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((type: ToastType, text: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), type, text });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(() => {
    return subscribeAuthState((u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [loadedSettings, loadedVehicles, loadedBills] = await Promise.all([
        fetchBusinessSettings(),
        fetchVehicles(),
        fetchAllBills(),
      ]);
      setSettings(loadedSettings);
      setVehicles(loadedVehicles);
      setBills(loadedBills);
      const nextNum = await fetchNextBillNumberPreview(loadedSettings);
      setNextBillNumber(nextNum);
    } catch {
      notify('error', 'Some data could not be refreshed. Showing saved device copy.');
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    if (user) {
      loadWorkspaceData();
    }
  }, [user, loadWorkspaceData]);

  const stats = useMemo(() => computeDashboardStats(bills), [bills]);

  const handleSelectTab = (tab: AppTab) => {
    setSelectedBill(null);
    if (tab !== 'create') {
      setEditingBill(null);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleStartNewBill = () => {
    setSelectedBill(null);
    setEditingBill(null);
    setActiveTab('create');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleSaveBill = async (
    bill: Bill,
    isNew: boolean,
    isBillNumberManual: boolean
  ): Promise<Bill> => {
    const saved = await saveBill({
      bill,
      isNew,
      isBillNumberManual,
      settings,
      userEmail: user?.email || 'owner',
    });

    setBills((prev) =>
      sortBillsNewestFirst(
        isNew ? [saved, ...prev] : prev.map((b) => (b.id === saved.id ? saved : b))
      )
    );
    const nextNum = await fetchNextBillNumberPreview(settings);
    setNextBillNumber(nextNum);
    return saved;
  };

  const handleBillIssued = (saved: Bill) => {
    setEditingBill(null);
    setSelectedBill(saved);
    setActiveTab('history');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleEditBill = (bill: Bill) => {
    setSelectedBill(null);
    setEditingBill(bill);
    setActiveTab('create');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleCancelBill = async (bill: Bill, reason: string) => {
    const updated = await cancelBill(bill, reason, user?.email || 'owner');
    setBills((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setSelectedBill(updated);
    notify('info', `Bill ${updated.billNumber} marked as cancelled.`);
  };

  const handleDeleteDraft = async (bill: Bill) => {
    await deleteDraftBill(bill);
    setBills((prev) => prev.filter((b) => b.id !== bill.id));
    setSelectedBill(null);
    notify('success', `Draft ${bill.billNumber} deleted.`);
  };

  const handleSaveSettings = async (next: BusinessSettings) => {
    const saved = await saveBusinessSettings(next);
    setSettings(saved);
    const nextNum = await fetchNextBillNumberPreview(saved);
    setNextBillNumber(nextNum);
    notify('success', 'Business settings saved.');
  };

  const handleSaveVehicle = async (input: {
    id?: string;
    registrationNumber: string;
    vehicleType: string;
    coachNumber: string;
    defaultDriverName: string;
  }) => {
    const saved = await upsertVehicle(input);
    setVehicles((prev) => {
      const exists = prev.some((v) => v.id === saved.id);
      const next = exists ? prev.map((v) => (v.id === saved.id ? saved : v)) : [...prev, saved];
      return next.sort((a, b) => a.registrationNumber.localeCompare(b.registrationNumber));
    });
    notify('success', `Saved vehicle ${saved.registrationNumber}.`);
  };

  const handleDeleteVehicle = async (id: string) => {
    await deleteVehicle(id);
    setVehicles((prev) => prev.filter((v) => v.id !== id));
    notify('info', 'Vehicle removed from saved list.');
  };

  const handleInstallPwa = async () => {
    const accepted = await promptInstall();
    if (accepted) {
      notify('success', 'Vikram Easy Cabs added to your home screen.');
    }
  };

  const handleSignOut = async () => {
    await signOutOwner();
    setUser(null);
    setSelectedBill(null);
    setEditingBill(null);
    setActiveTab('dashboard');
  };

  if (!authReady) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#0f2744] text-white">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-blue-300" />
          <p className="text-sm font-medium text-blue-100">Loading Vikram Easy Cabs...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login onLoginSuccess={(u) => setUser(u)} />;
  }

  // Dynamic Header Title
  let headerTitle = settings.businessName;
  let headerSubtitle: string | undefined = settings.businessCategory;
  let onBack: (() => void) | undefined;

  if (selectedBill) {
    headerTitle = `Bill ${selectedBill.billNumber}`;
    headerSubtitle = selectedBill.customerName || 'Invoice Details';
    onBack = () => setSelectedBill(null);
  } else if (activeTab === 'create') {
    headerTitle = editingBill ? `Edit ${editingBill.billNumber}` : 'Create New Bill';
    headerSubtitle = editingBill ? 'Update invoice details' : 'Auto-calculated taxi invoice';
    onBack = editingBill ? () => handleSelectTab('history') : undefined;
  } else if (activeTab === 'history') {
    headerTitle = 'Bill History';
    headerSubtitle = `${bills.length} saved record${bills.length === 1 ? '' : 's'}`;
  } else if (activeTab === 'settings') {
    headerTitle = 'Business Settings';
    headerSubtitle = 'Defaults, vehicles & account';
  }

  return (
    <div className="min-h-[100dvh] bg-[#f4f6f9] pb-20">
      <TopHeader
        title={headerTitle}
        subtitle={headerSubtitle}
        logoUrl={settings.logoUrl}
        isOnline={isOnline}
        isLocalMode={user.isLocalMode}
        onBack={onBack}
      />

      {!isOnline && (
        <div className="bg-amber-50 border-b border-amber-200 px-3.5 py-2 text-center text-xs font-medium text-amber-900 flex items-center justify-center gap-1.5">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          Offline mode: unsaved bills are kept safe on this phone.
        </div>
      )}

      <main className="mx-auto max-w-2xl px-3.5 pt-3.5">
        {selectedBill ? (
          <BillDetails
            bill={selectedBill}
            settings={settings}
            onEdit={handleEditBill}
            onCancelBill={handleCancelBill}
            onDeleteDraft={handleDeleteDraft}
            onNotify={notify}
          />
        ) : activeTab === 'dashboard' ? (
          <Dashboard
            settings={settings}
            bills={bills}
            stats={stats}
            loading={loadingData}
            canInstallPwa={canInstall}
            onInstallPwa={handleInstallPwa}
            onCreateBill={handleStartNewBill}
            onViewAllBills={() => handleSelectTab('history')}
            onOpenBill={(b) => {
              setSelectedBill(b);
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
            }}
          />
        ) : activeTab === 'create' ? (
          <CreateBill
            key={editingBill?.id || 'new-bill'}
            settings={settings}
            vehicles={vehicles}
            existingBills={bills}
            nextBillNumber={nextBillNumber}
            editingBill={editingBill}
            onSaveBill={handleSaveBill}
            onSaveVehicleIfNew={handleSaveVehicle}
            onBillIssued={handleBillIssued}
            onNotify={notify}
          />
        ) : activeTab === 'history' ? (
          <BillHistory
            bills={bills}
            loading={loadingData}
            onOpenBill={(b) => {
              setSelectedBill(b);
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
            }}
            onQuickPreview={(b) => setQuickPreviewBill(b)}
          />
        ) : (
          <Settings
            user={user}
            settings={settings}
            vehicles={vehicles}
            canInstallPwa={canInstall}
            isPwaInstalled={isInstalled}
            onInstallPwa={handleInstallPwa}
            onSaveSettings={handleSaveSettings}
            onSaveVehicle={handleSaveVehicle}
            onDeleteVehicle={handleDeleteVehicle}
            onSignOut={handleSignOut}
            onNotify={notify}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onSelect={handleSelectTab} />

      {quickPreviewBill && (
        <InvoicePreviewModal
          open={Boolean(quickPreviewBill)}
          bill={quickPreviewBill}
          settings={settings}
          onClose={() => setQuickPreviewBill(null)}
          onNotify={notify}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
