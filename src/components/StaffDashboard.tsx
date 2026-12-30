import { useEffect, useMemo, useState, FormEvent } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  Cloud,
  Copy,
  Download,
  FileBarChart2,
  Flame,
  Leaf,
  ListChecks,
  LogOut,
  MessageSquareText,
  QrCode,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AllowedParticipant,
  BlockedScanRecord,
  DashboardTab,
  MealType,
  ScanOutcome,
  ServedRecord,
  StaffSettings,
  StudentToken,
} from '../types';
import {
  DEFAULT_STAFF_PIN,
  DEFAULT_SUCCESS_MESSAGE,
  copyTextToClipboard,
  downloadCsv,
  escapeCsvCell,
  formatDateTime,
  formatPhone,
  formatTime,
  normalizePhone,
  playFeedbackTone,
} from '../utils/storage';
import { parseQrString } from '../utils/qr';
import {
  addParticipantToCloud,
  bulkAddParticipantsToCloud,
  clearBlockedScansInCloud,
  logBlockedScanToCloud,
  redeemAndExpireToken,
  removeParticipantFromCloud,
  saveEventSettingsToCloud,
} from '../utils/firestoreService';
import { QrScannerPanel } from './QrScannerPanel';
import { ScanResultModal } from './ScanResultModal';

interface StaffDashboardProps {
  participants: AllowedParticipant[];
  allTokens: StudentToken[];
  blockedRecords: BlockedScanRecord[];
  settings: StaffSettings;
  onLogout: () => void;
}

export function StaffDashboard({
  participants,
  allTokens,
  blockedRecords,
  settings,
  onLogout,
}: StaffDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('scanner');
  const [scanOutcome, setScanOutcome] = useState<ScanOutcome | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Participants tab state
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [participantError, setParticipantError] = useState<string | null>(null);
  const [participantSearch, setParticipantSearch] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  // Served list state
  const [servedFilter, setServedFilter] = useState<'all' | MealType>('all');
  const [servedSearch, setServedSearch] = useState('');
  const [copiedServed, setCopiedServed] = useState(false);

  // Settings state
  const [greetingDraft, setGreetingDraft] = useState(settings.successMessage);
  const [greetingSaved, setGreetingSaved] = useState(false);
  const [newPinDraft, setNewPinDraft] = useState('');
  const [pinSaved, setPinSaved] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);

  useEffect(() => {
    setGreetingDraft(settings.successMessage);
  }, [settings.successMessage]);

  // Derived served records from live tokens where status === 'expired'
  const servedRecords = useMemo<ServedRecord[]>(() => {
    return allTokens
      .filter((t) => t.status === 'expired')
      .map((t) => ({
        id: t.phone,
        tokenId: t.id,
        name: t.name,
        phone: t.phone,
        meal: t.meal,
        servedAt: t.scannedAt || t.createdAt,
        method: t.scannedMethod || 'camera',
      }))
      .sort((a, b) => new Date(b.servedAt).getTime() - new Date(a.servedAt).getTime());
  }, [allTokens]);

  const totals = useMemo(() => {
    const vegServed = servedRecords.filter((r) => r.meal === 'veg').length;
    const nonVegServed = servedRecords.filter((r) => r.meal === 'non-veg').length;
    const totalServed = servedRecords.length;
    const repeatBlocked = blockedRecords.filter((b) => b.reason === 'repeat').length;
    return {
      registered: participants.length,
      totalServed,
      vegServed,
      nonVegServed,
      repeatBlocked,
    };
  }, [participants, servedRecords, blockedRecords]);

  const servedByPhone = useMemo(() => {
    const map = new Map<string, ServedRecord>();
    for (const rec of servedRecords) {
      map.set(rec.phone, rec);
    }
    return map;
  }, [servedRecords]);

  const notYetServed = useMemo(
    () => participants.filter((p) => !servedByPhone.has(p.phone)),
    [participants, servedByPhone]
  );

  // Core verification & expiration logic synced to Firestore
  const processToken = async (
    name: string,
    phone: string,
    meal: MealType,
    tokenId: string,
    method: 'camera' | 'photo' | 'manual'
  ) => {
    setActionError(null);
    const allowedMatch = participants.find((p) => p.phone === phone);

    if (!allowedMatch) {
      void logBlockedScanToCloud({
        name: name || 'Unknown',
        phone,
        meal,
        reason: 'unlisted',
      }).catch(() => {});
      playFeedbackTone('error');
      setScanOutcome({
        status: 'unlisted',
        name: name || 'Unknown student',
        phone,
        meal,
      });
      return;
    }

    setBusyAction(true);
    try {
      const result = await redeemAndExpireToken({
        phone,
        name: allowedMatch.name,
        meal,
        tokenId,
        method,
        message: settings.successMessage,
      });

      if (result.status === 'repeat') {
        void logBlockedScanToCloud({
          name: allowedMatch.name,
          phone,
          meal: result.token.meal,
          reason: 'repeat',
          originalServedAt: result.token.scannedAt || result.token.createdAt,
        }).catch(() => {});
        playFeedbackTone('warning');
        setScanOutcome({
          status: 'repeat',
          name: allowedMatch.name,
          phone,
          meal: result.token.meal,
          originalServedAt: result.token.scannedAt || result.token.createdAt,
        });
        return;
      }

      playFeedbackTone('success');
      setScanOutcome({
        status: 'approved',
        name: allowedMatch.name,
        phone,
        meal: result.token.meal,
        greeting: result.token.scannedMessage || settings.successMessage,
        servedAt: result.token.scannedAt || new Date().toISOString(),
        recordId: result.token.id,
      });
    } catch {
      setActionError(
        'Could not update the token. Please check your internet connection and scan again.'
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleDecodedQr = (raw: string, method: 'camera' | 'photo') => {
    const parsed = parseQrString(raw);
    if (!parsed) {
      void logBlockedScanToCloud({
        name: 'Invalid QR',
        phone: '—',
        reason: 'invalid',
      }).catch(() => {});
      playFeedbackTone('error');
      setScanOutcome({ status: 'invalid', rawText: raw });
      return;
    }
    void processToken(parsed.name, parsed.phone, parsed.meal, parsed.id, method);
  };

  const handleManualServe = (phone: string, meal: MealType) => {
    const match = participants.find((p) => p.phone === phone);
    void processToken(
      match?.name ?? 'Unknown student',
      phone,
      meal,
      `MAN-${phone.slice(-4)}`,
      'manual'
    );
  };

  const handleAddParticipant = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = newName.trim();
    const cleanedPhone = normalizePhone(newPhone);

    if (cleanedName.length < 2) {
      setParticipantError('Enter the participant name.');
      return;
    }
    if (cleanedPhone.length !== 10) {
      setParticipantError('Enter a valid 10-digit phone number.');
      return;
    }
    if (participants.some((p) => p.phone === cleanedPhone)) {
      setParticipantError('This phone number is already on the allowed list.');
      return;
    }

    setParticipantError(null);
    setBusyAction(true);
    try {
      await addParticipantToCloud(cleanedName, cleanedPhone);
      setNewName('');
      setNewPhone('');
    } catch {
      setParticipantError('Could not save participant. Check connection and try again.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddAndAllowFromModal = async (name: string, phone: string) => {
    try {
      if (!participants.some((p) => p.phone === phone)) {
        await addParticipantToCloud(name, phone);
      }
    } finally {
      setScanOutcome(null);
    }
  };

  const handleBulkAdd = async () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setBulkFeedback('Paste one participant per line, e.g. Priya Sharma, 9876543210');
      return;
    }

    const existingPhones = new Set(participants.map((p) => p.phone));
    const added: Array<{ name: string; phone: string }> = [];
    let skipped = 0;

    for (const line of lines) {
      const phoneMatch = line.match(/(?:\+?91[\s-]?)?(\d[\d\s-]{8,14}\d)/);
      const rawPhone = phoneMatch ? normalizePhone(phoneMatch[1]) : '';
      const rawName = phoneMatch
        ? line.replace(phoneMatch[0], '').replace(/[,\t;|]+/g, ' ').trim()
        : '';

      if (rawPhone.length !== 10 || rawName.length < 1 || existingPhones.has(rawPhone)) {
        skipped++;
        continue;
      }

      existingPhones.add(rawPhone);
      added.push({ name: rawName, phone: rawPhone });
    }

    if (added.length > 0) {
      setBusyAction(true);
      try {
        await bulkAddParticipantsToCloud(added);
        setBulkText('');
      } catch {
        setBulkFeedback('Could not save the pasted list. Please try again.');
        setBusyAction(false);
        return;
      } finally {
        setBusyAction(false);
      }
    }

    setBulkFeedback(
      `Added ${added.length} participant${added.length === 1 ? '' : 's'}${
        skipped > 0 ? ` · ${skipped} skipped (duplicate or invalid)` : ''
      }.`
    );
  };

  const handleRemoveParticipant = async (phone: string) => {
    try {
      await removeParticipantFromCloud(phone);
    } catch {
      setActionError('Could not remove participant. Please try again.');
    }
  };

  const handleCopyServedList = async () => {
    const header = `Magic Bus Graduation Day — Served List (${servedRecords.length} total: ${totals.vegServed} Veg, ${totals.nonVegServed} Non-Veg)`;
    const rows = servedRecords.map(
      (r, idx) =>
        `${idx + 1}. ${r.name} (${formatPhone(r.phone)}) — ${
          r.meal === 'veg' ? 'Veg' : 'Non-Veg'
        } — ${formatTime(r.servedAt)} [Expired]`
    );
    const text = [header, '', ...rows].join('\n');
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedServed(true);
      setTimeout(() => setCopiedServed(false), 2500);
    }
  };

  const handleDownloadServedCsv = () => {
    const lines = [
      ['Name', 'Phone', 'Meal', 'Status', 'Time Served', 'Method', 'Token ID'].join(','),
      ...servedRecords.map((r) =>
        [
          escapeCsvCell(r.name),
          escapeCsvCell(r.phone),
          escapeCsvCell(r.meal === 'veg' ? 'Veg' : 'Non-Veg'),
          'Expired / Used',
          escapeCsvCell(formatDateTime(r.servedAt)),
          escapeCsvCell(r.method),
          escapeCsvCell(r.tokenId),
        ].join(',')
      ),
    ];
    downloadCsv('magic-bus-served-list.csv', lines.join('\n'));
  };

  const handleDownloadReportCsv = () => {
    const repeatLogs = blockedRecords.filter((b) => b.reason === 'repeat');
    const lines: string[] = [
      'SECTION,SUMMARY',
      ['Registered Students', totals.registered].join(','),
      ['Total Meals Served', totals.totalServed].join(','),
      ['Veg Served', totals.vegServed].join(','),
      ['Non-Veg Served', totals.nonVegServed].join(','),
      ['Not Yet Served', notYetServed.length].join(','),
      ['Repeat Scans Blocked', repeatLogs.length].join(','),
      '',
      'MEALS SERVED (EXPIRED TOKENS)',
      'Name,Phone,Meal,Time Served,Method',
      ...servedRecords.map((r) =>
        [
          escapeCsvCell(r.name),
          escapeCsvCell(r.phone),
          escapeCsvCell(r.meal === 'veg' ? 'Veg' : 'Non-Veg'),
          escapeCsvCell(formatDateTime(r.servedAt)),
          escapeCsvCell(r.method),
        ].join(',')
      ),
      '',
      'NOT YET SERVED',
      'Name,Phone',
      ...notYetServed.map((p) =>
        [escapeCsvCell(p.name), escapeCsvCell(p.phone)].join(',')
      ),
      '',
      'REPEAT SCANS BLOCKED',
      'Name,Phone,Meal,Attempted At,Originally Served At',
      ...repeatLogs.map((b) =>
        [
          escapeCsvCell(b.name),
          escapeCsvCell(b.phone),
          escapeCsvCell(b.meal === 'veg' ? 'Veg' : b.meal === 'non-veg' ? 'Non-Veg' : ''),
          escapeCsvCell(formatDateTime(b.attemptedAt)),
          escapeCsvCell(b.originalServedAt ? formatDateTime(b.originalServedAt) : ''),
        ].join(',')
      ),
    ];
    downloadCsv('magic-bus-graduation-report.csv', lines.join('\n'));
  };

  const handleSaveGreeting = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = greetingDraft.trim() || DEFAULT_SUCCESS_MESSAGE;
    try {
      await saveEventSettingsToCloud({ ...settings, successMessage: cleaned });
      setGreetingDraft(cleaned);
      setGreetingSaved(true);
      setTimeout(() => setGreetingSaved(false), 2500);
    } catch {
      setActionError('Could not save greeting message. Please try again.');
    }
  };

  const handleSavePin = async (e: FormEvent) => {
    e.preventDefault();
    const digits = newPinDraft.replace(/\D/g, '');
    if (digits.length < 4 || digits.length > 6) {
      setPinError('PIN must be 4 to 6 digits.');
      return;
    }
    try {
      await saveEventSettingsToCloud({ ...settings, pin: digits });
      setNewPinDraft('');
      setPinError(null);
      setPinSaved(true);
      setTimeout(() => setPinSaved(false), 2500);
    } catch {
      setPinError('Could not update PIN. Please try again.');
    }
  };

  const filteredParticipants = useMemo(() => {
    const q = participantSearch.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(
      (p) => p.name.toLowerCase().includes(q) || p.phone.includes(q)
    );
  }, [participants, participantSearch]);

  const filteredServed = useMemo(() => {
    const q = servedSearch.trim().toLowerCase();
    return servedRecords.filter((r) => {
      if (servedFilter !== 'all' && r.meal !== servedFilter) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.phone.includes(q);
    });
  }, [servedRecords, servedFilter, servedSearch]);

  const repeatBlockedLogs = useMemo(
    () => blockedRecords.filter((b) => b.reason === 'repeat'),
    [blockedRecords]
  );

  const vegPercent =
    totals.totalServed > 0
      ? Math.round((totals.vegServed / totals.totalServed) * 100)
      : 0;
  const nonVegPercent = totals.totalServed > 0 ? 100 - vegPercent : 0;

  const tabs: Array<{ id: DashboardTab; label: string; icon: typeof QrCode }> = [
    { id: 'scanner', label: 'Scanner', icon: QrCode },
    { id: 'participants', label: 'Participants', icon: Users },
    { id: 'served', label: 'Served list', icon: ListChecks },
    { id: 'report', label: 'Report', icon: FileBarChart2 },
    { id: 'settings', label: 'Message', icon: MessageSquareText },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Staff dashboard
          </h2>
          <p className="text-sm text-stone-600">
            Scan tokens to expire them and send a live message to each student&apos;s QR page.
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-800 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut size={16} />
          <span>Log out</span>
        </button>
      </div>

      {/* Live cross-device sync notice */}
      <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/90 text-emerald-950 text-xs sm:text-sm">
        <Cloud size={17} className="shrink-0 mt-0.5 text-emerald-700" />
        <p>
          Synced live across mobile and desktop. Each phone number gets one token that expires permanently the moment it is scanned.
        </p>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-5 flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm"
        >
          <AlertCircle size={17} className="shrink-0 text-red-600" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Totals Strip (4 KPI metrics) */}
      <section
        aria-label="Meal distribution totals"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6"
      >
        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-stone-500">Registered students</p>
          <p className="mt-1 font-mono text-3xl font-bold text-stone-900 tabular-nums">
            {totals.registered}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-stone-500">Meals served (Expired)</p>
          <p className="mt-1 font-mono text-3xl font-bold text-stone-900 tabular-nums">
            {totals.totalServed}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-green-700 flex items-center gap-1">
            <Leaf size={13} />
            Veg served
          </p>
          <p className="mt-1 font-mono text-3xl font-bold text-green-800 tabular-nums">
            {totals.vegServed}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-red-700 flex items-center gap-1">
            <Flame size={13} />
            Non-Veg served
          </p>
          <p className="mt-1 font-mono text-3xl font-bold text-red-800 tabular-nums">
            {totals.nonVegServed}
          </p>
        </div>
      </section>

      {/* Dashboard Navigation Tabs */}
      <nav
        aria-label="Dashboard sections"
        className="flex items-center gap-1.5 p-1.5 mb-6 rounded-2xl bg-stone-200/70 overflow-x-auto"
      >
        {tabs.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                isActive
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: SCANNER */}
      {activeTab === 'scanner' && (
        <QrScannerPanel
          onDecodedQr={handleDecodedQr}
          onManualServe={handleManualServe}
          paused={scanOutcome !== null || busyAction}
        />
      )}

      {/* TAB 2: ALLOWED PARTICIPANTS */}
      {activeTab === 'participants' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Add Form */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs space-y-5">
            <div>
              <h3 className="text-lg font-bold text-stone-900">
                Allowed participants
              </h3>
              <p className="mt-1 text-sm text-stone-600">
                Only listed phone numbers can be served. Unlisted numbers are rejected.
              </p>
            </div>

            <form onSubmit={handleAddParticipant} className="space-y-3.5">
              <div>
                <label
                  htmlFor="p-name"
                  className="block text-sm font-semibold text-stone-800 mb-1"
                >
                  Name
                </label>
                <input
                  id="p-name"
                  type="text"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (participantError) setParticipantError(null);
                  }}
                  placeholder="Student full name"
                  className="w-full h-11 px-3.5 rounded-xl bg-stone-50 border border-stone-300 text-stone-900 focus:outline-none focus:bg-white focus:border-amber-500 focus:ring-3 focus:ring-amber-200"
                />
              </div>

              <div>
                <label
                  htmlFor="p-phone"
                  className="block text-sm font-semibold text-stone-800 mb-1"
                >
                  10-digit phone number
                </label>
                <input
                  id="p-phone"
                  type="tel"
                  inputMode="numeric"
                  value={newPhone}
                  onChange={(e) => {
                    setNewPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                    if (participantError) setParticipantError(null);
                  }}
                  placeholder="e.g. 9876543210"
                  maxLength={10}
                  className="w-full h-11 px-3.5 rounded-xl bg-stone-50 border border-stone-300 font-mono text-stone-900 focus:outline-none focus:bg-white focus:border-amber-500 focus:ring-3 focus:ring-amber-200"
                />
              </div>

              {participantError && (
                <p className="flex items-center gap-1.5 text-sm text-red-700 font-medium">
                  <AlertCircle size={15} />
                  <span>{participantError}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={busyAction}
                className="w-full h-11 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-70 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <UserPlus size={17} />
                <span>Add participant</span>
              </button>
            </form>

            {/* Bulk Add Collapsible */}
            <div className="pt-4 border-t border-stone-100">
              <button
                type="button"
                onClick={() => {
                  setShowBulk((v) => !v);
                  setBulkFeedback(null);
                }}
                className="text-sm font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
              >
                {showBulk ? 'Hide bulk paste' : 'Paste multiple participants at once'}
              </button>

              {showBulk && (
                <div className="mt-3 space-y-2.5">
                  <textarea
                    rows={5}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={`One per line:\nPriya Sharma, 9876543210\nArjun Kumar, 9123456789`}
                    className="w-full p-3 rounded-xl bg-stone-50 border border-stone-300 text-sm font-mono text-stone-900 focus:outline-none focus:bg-white focus:border-amber-500 focus:ring-3 focus:ring-amber-200"
                  />
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={handleBulkAdd}
                    className="w-full h-10 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-70 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Add pasted list
                  </button>
                  {bulkFeedback && (
                    <p className="text-xs font-medium text-stone-700">
                      {bulkFeedback}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Participant List */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-lg font-bold text-stone-900 tabular-nums">
                Registered list ({participants.length})
              </h3>
              <div className="relative w-full sm:w-56">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                />
                <input
                  type="text"
                  value={participantSearch}
                  onChange={(e) => setParticipantSearch(e.target.value)}
                  placeholder="Search name or phone"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-stone-50 border border-stone-200 text-sm text-stone-900 focus:outline-none focus:bg-white focus:border-amber-500"
                />
              </div>
            </div>

            {participants.length === 0 ? (
              <div className="py-12 px-4 text-center rounded-xl border border-dashed border-stone-200 bg-stone-50/50">
                <Users size={30} className="mx-auto text-stone-400 mb-2" />
                <p className="font-semibold text-stone-800">
                  No participants added yet
                </p>
                <p className="mt-1 text-sm text-stone-500 max-w-xs mx-auto">
                  Add students by name and 10-digit phone number so their QR tokens are approved at the counter.
                </p>
              </div>
            ) : filteredParticipants.length === 0 ? (
              <p className="py-8 text-center text-sm text-stone-500">
                No matching participants found.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 max-h-[480px] overflow-y-auto">
                {filteredParticipants.map((p) => {
                  const served = servedByPhone.get(p.phone);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-stone-900 truncate">
                          {p.name}
                        </p>
                        <p className="text-xs text-stone-500 font-mono tabular-nums">
                          {formatPhone(p.phone)}
                          <span aria-hidden="true"> · </span>
                          {served ? (
                            <span className="text-green-700 font-sans font-semibold">
                              Served &amp; expired ({served.meal === 'veg' ? 'Veg' : 'Non-Veg'} at{' '}
                              {formatTime(served.servedAt)})
                            </span>
                          ) : (
                            <span className="text-stone-500 font-sans">
                              Not served yet
                            </span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveParticipant(p.phone)}
                        aria-label={`Remove ${p.name}`}
                        className="p-2 min-h-[38px] min-w-[38px] rounded-lg text-stone-400 hover:text-red-700 hover:bg-red-50 transition-colors shrink-0 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SERVED LIST */}
      {activeTab === 'served' && (
        <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-lg font-bold text-stone-900">
                Served list
              </h3>
              <p className="text-sm text-stone-600 tabular-nums">
                {servedRecords.length} expired token{servedRecords.length === 1 ? '' : 's'} recorded live across all devices.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyServedList}
                disabled={servedRecords.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-stone-800 text-sm font-semibold transition-colors cursor-pointer"
              >
                {copiedServed ? <Check size={15} /> : <Copy size={15} />}
                <span>{copiedServed ? 'Copied' : 'Copy list'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadServedCsv}
                disabled={servedRecords.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-stone-950 text-sm font-bold transition-colors cursor-pointer"
              >
                <Download size={15} />
                <span>Download CSV</span>
              </button>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 self-start">
              {(['all', 'veg', 'non-veg'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setServedFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    servedFilter === f
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {f === 'all' ? 'All' : f === 'veg' ? 'Veg' : 'Non-Veg'}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
              />
              <input
                type="text"
                value={servedSearch}
                onChange={(e) => setServedSearch(e.target.value)}
                placeholder="Search served list"
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-stone-50 border border-stone-200 text-sm text-stone-900 focus:outline-none focus:bg-white focus:border-amber-500"
              />
            </div>
          </div>

          {servedRecords.length === 0 ? (
            <div className="py-12 px-4 text-center rounded-xl border border-dashed border-stone-200 bg-stone-50/50">
              <ListChecks size={30} className="mx-auto text-stone-400 mb-2" />
              <p className="font-semibold text-stone-800">
                No meals served yet
              </p>
              <p className="mt-1 text-sm text-stone-500">
                When you scan a listed student&apos;s QR code, their token expires and they appear here immediately.
              </p>
            </div>
          ) : filteredServed.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-500">
              No records match your current filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200 text-xs font-semibold text-stone-500">
                    <th className="py-2.5 pr-4">Student</th>
                    <th className="py-2.5 pr-4">Phone</th>
                    <th className="py-2.5 pr-4">Meal</th>
                    <th className="py-2.5 pr-4">Time served</th>
                    <th className="py-2.5 text-right">Token</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-sm">
                  {filteredServed.map((r) => (
                    <tr key={r.id} className="hover:bg-stone-50/70">
                      <td className="py-3 pr-4 font-semibold text-stone-900 whitespace-nowrap">
                        {r.name}
                      </td>
                      <td className="py-3 pr-4 font-mono text-stone-600 tabular-nums whitespace-nowrap">
                        {formatPhone(r.phone)}
                      </td>
                      <td
                        className={`py-3 pr-4 font-semibold whitespace-nowrap ${
                          r.meal === 'veg' ? 'text-green-700' : 'text-red-700'
                        }`}
                      >
                        {r.meal === 'veg' ? 'Veg' : 'Non-Veg'}
                      </td>
                      <td className="py-3 pr-4 font-mono text-stone-600 tabular-nums whitespace-nowrap">
                        {formatTime(r.servedAt)}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap text-xs font-semibold text-stone-500">
                        <span className="inline-flex items-center gap-1">
                          <Ban size={12} className="text-red-600" />
                          Expired
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Bottom Log out action */}
          <div className="mt-6 pt-4 border-t border-stone-100 flex justify-end">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-red-700 transition-colors cursor-pointer"
            >
              <LogOut size={15} />
              <span>Log out of staff dashboard</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: REPORT */}
      {activeTab === 'report' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  Graduation day meal report
                </h3>
                <p className="text-sm text-stone-600">
                  Breakdown by meal type, students not yet served, and repeat scans blocked.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadReportCsv}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm transition-colors cursor-pointer"
              >
                <Download size={16} />
                <span>Download report CSV</span>
              </button>
            </div>

            {/* Meals served by type bar */}
            <div className="pb-5 border-b border-stone-100">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm mb-2">
                <span className="font-semibold text-stone-800">
                  Meals served by type
                </span>
                <span className="font-mono text-xs text-stone-600 tabular-nums">
                  Veg: {totals.vegServed} ({vegPercent}%) · Non-Veg:{' '}
                  {totals.nonVegServed} ({nonVegPercent}%)
                </span>
              </div>
              <div className="h-4 w-full rounded-full bg-stone-100 overflow-hidden flex">
                {totals.vegServed > 0 && (
                  <div
                    className="h-full bg-green-600 transition-all duration-300"
                    style={{ width: `${vegPercent}%` }}
                  />
                )}
                {totals.nonVegServed > 0 && (
                  <div
                    className="h-full bg-red-600 transition-all duration-300"
                    style={{ width: `${nonVegPercent}%` }}
                  />
                )}
              </div>
            </div>

            {/* Summary counts row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5">
              <div className="p-4 rounded-xl bg-stone-50">
                <p className="text-xs font-medium text-stone-500">
                  Students served
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-stone-900 tabular-nums">
                  {totals.totalServed} / {totals.registered}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-stone-50">
                <p className="text-xs font-medium text-stone-500">
                  Students not yet served
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-stone-900 tabular-nums">
                  {notYetServed.length}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-amber-50">
                <p className="text-xs font-medium text-amber-800">
                  Repeat scans blocked
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-amber-900 tabular-nums">
                  {repeatBlockedLogs.length}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Students Not Yet Served */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs">
              <h4 className="font-bold text-stone-900 mb-3 tabular-nums">
                Students not yet served ({notYetServed.length})
              </h4>
              {notYetServed.length === 0 ? (
                <p className="text-sm text-stone-500 py-6 text-center">
                  {participants.length === 0
                    ? 'Add allowed participants to track who has not been served yet.'
                    : 'Every registered student has been served!'}
                </p>
              ) : (
                <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">
                  {notYetServed.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <span className="font-medium text-stone-900">{p.name}</span>
                      <span className="font-mono text-xs text-stone-500 tabular-nums">
                        {formatPhone(p.phone)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Repeat Scans Blocked */}
            <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs">
              <h4 className="font-bold text-stone-900 mb-3 tabular-nums">
                Repeat scans blocked ({repeatBlockedLogs.length})
              </h4>
              {repeatBlockedLogs.length === 0 ? (
                <p className="text-sm text-stone-500 py-6 text-center">
                  No repeat scans have been blocked yet.
                </p>
              ) : (
                <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">
                  {repeatBlockedLogs.map((b) => (
                    <div key={b.id} className="py-2.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-stone-900">
                          {b.name}
                        </span>
                        <span className="font-mono text-xs text-amber-800 tabular-nums">
                          {formatTime(b.attemptedAt)}
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 font-mono tabular-nums">
                        {formatPhone(b.phone)}
                        {b.originalServedAt && (
                          <span className="font-sans">
                            {' '}· Originally served at {formatTime(b.originalServedAt)}
                          </span>
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SUCCESS MESSAGE & SETTINGS */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Custom Success Greeting */}
          <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs">
            <h3 className="text-lg font-bold text-stone-900">
              Success message sent to students
            </h3>
            <p className="mt-1 text-sm text-stone-600">
              This greeting appears in the staff pop-up AND is pushed live to the student&apos;s QR page right when their token is scanned.
            </p>

            <form onSubmit={handleSaveGreeting} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="greeting-input"
                  className="block text-sm font-semibold text-stone-800 mb-1.5"
                >
                  Greeting message
                </label>
                <textarea
                  id="greeting-input"
                  rows={3}
                  maxLength={200}
                  value={greetingDraft}
                  onChange={(e) => setGreetingDraft(e.target.value)}
                  className="w-full p-3 rounded-xl bg-stone-50 border border-stone-300 text-stone-900 text-sm focus:outline-none focus:bg-white focus:border-amber-500 focus:ring-3 focus:ring-amber-200"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition-colors cursor-pointer"
                >
                  {greetingSaved ? <Check size={16} /> : null}
                  <span>{greetingSaved ? 'Saved!' : 'Save message'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setGreetingDraft(DEFAULT_SUCCESS_MESSAGE);
                    await saveEventSettingsToCloud({
                      ...settings,
                      successMessage: DEFAULT_SUCCESS_MESSAGE,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 h-11 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <RotateCcw size={14} />
                  Reset default
                </button>
              </div>
            </form>

            {/* Preview */}
            <div className="mt-5 p-4 rounded-xl bg-green-700 text-white text-center">
              <p className="text-xs text-green-100">Live preview on student&apos;s QR page</p>
              <p className="mt-1 font-extrabold text-base">
                Message from Magic Bus Staff
              </p>
              <p className="mt-0.5 text-sm text-green-50">
                “{greetingDraft.trim() || DEFAULT_SUCCESS_MESSAGE}”
              </p>
            </div>
          </div>

          {/* Staff PIN & Audit Log */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs">
              <h3 className="text-lg font-bold text-stone-900">
                Change staff PIN
              </h3>
              <p className="mt-1 text-sm text-stone-600">
                Default PIN is <span className="font-mono font-semibold">{DEFAULT_STAFF_PIN}</span>. Synced across all staff devices.
              </p>
              <form onSubmit={handleSavePin} className="mt-4 flex flex-wrap gap-2.5">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={newPinDraft}
                  onChange={(e) => {
                    setNewPinDraft(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (pinError) setPinError(null);
                  }}
                  placeholder="New PIN (4–6 digits)"
                  className="flex-1 min-w-[160px] h-11 px-3.5 rounded-xl bg-stone-50 border border-stone-300 font-mono text-stone-900 focus:outline-none focus:bg-white focus:border-amber-500"
                />
                <button
                  type="submit"
                  className="h-11 px-5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  {pinSaved ? 'PIN updated' : 'Update PIN'}
                </button>
              </form>
              {pinError && (
                <p className="mt-2 text-sm text-red-700 font-medium">{pinError}</p>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-xs">
              <h3 className="text-lg font-bold text-stone-900">
                Token security &amp; logs
              </h3>
              <p className="mt-1 text-sm text-stone-600">
                Expired tokens stay permanently locked so no one can reuse a phone number for a second meal. You can clear blocked-scan audit logs below after downloading your report.
              </p>

              <div className="mt-4">
                {confirmClearLogs ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-amber-950">
                      Clear blocked scan logs?
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await clearBlockedScansInCloud();
                          setConfirmClearLogs(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Yes, clear logs
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearLogs(false)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-stone-700 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearLogs(true)}
                    className="w-full h-10 rounded-xl border border-stone-300 hover:bg-stone-50 text-stone-800 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Clear blocked scan logs
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pop-up Result Modal */}
      {scanOutcome && (
        <ScanResultModal
          outcome={scanOutcome}
          onClose={() => setScanOutcome(null)}
          onAddAndAllow={
            scanOutcome.status === 'unlisted'
              ? handleAddAndAllowFromModal
              : undefined
          }
        />
      )}
    </main>
  );
}
