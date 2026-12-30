import { useState, useCallback, useEffect } from 'react';
import {
  AllowedParticipant,
  AppView,
  BlockedScanRecord,
  StaffSettings,
  StudentToken,
} from './types';
import {
  DEFAULT_SETTINGS,
  loadStaffLoggedIn,
  loadStudentToken,
  saveStaffLoggedIn,
  saveStudentToken,
} from './utils/storage';
import {
  subscribeToAllTokens,
  subscribeToBlockedScans,
  subscribeToEventSettings,
  subscribeToParticipants,
} from './utils/firestoreService';
import { MagicBusHeader } from './components/MagicBusHeader';
import { RoleSelector } from './components/RoleSelector';
import { StudentForm } from './components/StudentForm';
import { FoodTokenTicket } from './components/FoodTokenTicket';
import { StaffLogin } from './components/StaffLogin';
import { StaffDashboard } from './components/StaffDashboard';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [studentToken, setStudentToken] = useState<StudentToken | null>(() =>
    loadStudentToken()
  );
  const [alreadyExistedNotice, setAlreadyExistedNotice] = useState(false);
  const [staffLoggedIn, setStaffLoggedIn] = useState<boolean>(() =>
    loadStaffLoggedIn()
  );

  // Live synced cloud state
  const [participants, setParticipants] = useState<AllowedParticipant[]>([]);
  const [allTokens, setAllTokens] = useState<StudentToken[]>([]);
  const [blockedRecords, setBlockedRecords] = useState<BlockedScanRecord[]>([]);
  const [settings, setSettings] = useState<StaffSettings>(DEFAULT_SETTINGS);

  // Always keep event settings synced (PIN + greeting message)
  useEffect(() => {
    const unsubscribe = subscribeToEventSettings(setSettings, () => {});
    return unsubscribe;
  }, []);

  // Only subscribe to staff collections while staff is logged in (saves read quota!)
  useEffect(() => {
    if (!staffLoggedIn) return;
    const unsubParticipants = subscribeToParticipants(setParticipants, () => {});
    const unsubTokens = subscribeToAllTokens(setAllTokens, () => {});
    const unsubBlocked = subscribeToBlockedScans(setBlockedRecords, () => {});
    return () => {
      unsubParticipants();
      unsubTokens();
      unsubBlocked();
    };
  }, [staffLoggedIn]);

  const handleTokenReady = useCallback(
    (token: StudentToken, alreadyExisted: boolean) => {
      setStudentToken(token);
      saveStudentToken(token);
      setAlreadyExistedNotice(alreadyExisted);
      setView('token');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleTokenUpdate = useCallback((updated: StudentToken) => {
    setStudentToken(updated);
    saveStudentToken(updated);
  }, []);

  const handleStaffLoginSuccess = useCallback(() => {
    setStaffLoggedIn(true);
    saveStaffLoggedIn(true);
    setView('staff-dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStaffLogout = useCallback(() => {
    setStaffLoggedIn(false);
    saveStaffLoggedIn(false);
    setView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigate = useCallback((nextView: AppView) => {
    setAlreadyExistedNotice(false);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900">
      <MagicBusHeader
        onLogoClick={() => navigate('home')}
        compact={view === 'staff-dashboard' || view === 'token'}
      />

      <div className="flex-1">
        {view === 'home' && (
          <RoleSelector
            onSelectStudent={() => navigate('student')}
            onSelectStaff={() =>
              navigate(staffLoggedIn ? 'staff-dashboard' : 'staff-login')
            }
            existingToken={studentToken}
            onViewExistingToken={() => navigate('token')}
          />
        )}

        {view === 'student' && (
          <StudentForm
            initialToken={studentToken}
            onTokenReady={handleTokenReady}
            onBack={() => navigate('home')}
          />
        )}

        {view === 'token' && studentToken && (
          <FoodTokenTicket
            token={studentToken}
            alreadyExistedNotice={alreadyExistedNotice}
            onTokenUpdate={handleTokenUpdate}
            onSwitchPhone={() => navigate('student')}
            onHome={() => navigate('home')}
          />
        )}

        {view === 'staff-login' && (
          <StaffLogin
            correctPin={settings.pin}
            onSuccess={handleStaffLoginSuccess}
            onBack={() => navigate('home')}
          />
        )}

        {view === 'staff-dashboard' && (
          <StaffDashboard
            participants={participants}
            allTokens={allTokens}
            blockedRecords={blockedRecords}
            settings={settings}
            onLogout={handleStaffLogout}
          />
        )}
      </div>

      <footer className="mt-10 border-t border-stone-200/80 py-5 px-4 text-center text-xs text-stone-500">
        <p>Magic Bus Graduation Day · Childhood to Livelihood</p>
      </footer>
    </div>
  );
}
