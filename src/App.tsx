import React, { useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, sendEmailVerification, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  BookOpenCheck,
  Compass,
  Eye,
  EyeOff,
  FileText,
  HeartHandshake,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Navigation,
  Radio,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { auth, testFirestoreConnection } from './lib/firebase';
import {
  applyContactResponseToRelayState,
  createEmergencyFS,
  createIncidentFS,
  createJourneyFS,
  createRehearsalFS,
  deleteContactFS,
  deleteIncidentFS,
  generateIncidentCode,
  generateSafeId,
  generateShareCode,
  loadLocalWorkspace,
  logCheckInFS,
  lookupSharedJourneyFS,
  resetLocalWorkspace,
  respondToRescueRelayFS,
  saveContactFS,
  saveLocalWorkspace,
  subscribeToUserWorkspace,
  updateEmergencyFS,
  updateIncidentFS,
  updateIncidentStatusFS,
  updateJourneyFS,
  upsertUserProfileFS,
  type WorkspaceState,
} from './services/sentraDataService';
import type {
  AftercareStructuredSummary,
  AIActionKey,
  AppView,
  ContactResponseStatus,
  DetectedJourneyEvent,
  EmergencyEvent,
  EmergencyTriggerType,
  EvidenceTimelineItem,
  IncidentCategory,
  IncidentReport,
  Journey,
  LocationMode,
  RelayActivityUpdate,
  RelayContactResponse,
  RelayTimelineEntry,
  RescueRelay,
  SafetyRehearsal,
  SharedJourney,
  TravelMode,
  TrustedContact,
  UserProfile,
} from './types/sentra';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { OnboardingView } from './components/OnboardingView';
import { OverviewDashboard } from './components/OverviewDashboard';
import { AICompanionModule } from './components/AICompanionModule';
import { JourneyGuardianModule } from './components/JourneyGuardianModule';
import { SafeExitModule } from './components/SafeExitModule';
import { EvidenceGuardianModule } from './components/EvidenceGuardianModule';
import { TrustedCircleModule } from './components/TrustedCircleModule';
import { HistoryAnalyticsModule } from './components/HistoryAnalyticsModule';
import { ProfileSettingsModule } from './components/ProfileSettingsModule';
import { RescueRelayModule } from './components/RescueRelayModule';
import { AftercareModule } from './components/AftercareModule';
import { SafetyRehearsalModule } from './components/SafetyRehearsalModule';
import {
  EmergencyWorkflowModal,
  HoldSosButton,
} from './components/EmergencyControls';

const NAV_ITEMS: Array<{
  view: AppView;
  label: string;
  icon: React.ReactNode;
}> = [
  { view: 'dashboard', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
  { view: 'rescue-relay', label: 'Rescue Relay', icon: <Radio className="w-4 h-4" /> },
  { view: 'companion', label: 'SENTRA AI', icon: <MessageSquare className="w-4 h-4" /> },
  { view: 'journey', label: 'Journey Guardian', icon: <Navigation className="w-4 h-4" /> },
  { view: 'safe-exit', label: 'Safe Exit', icon: <Compass className="w-4 h-4" /> },
  { view: 'evidence', label: 'Evidence Guardian', icon: <FileText className="w-4 h-4" /> },
  { view: 'aftercare', label: 'Aftercare', icon: <HeartHandshake className="w-4 h-4" /> },
  { view: 'safety-rehearsal', label: 'Safety Rehearsal', icon: <BookOpenCheck className="w-4 h-4" /> },
  { view: 'trusted-circle', label: 'Trusted Circle', icon: <Users className="w-4 h-4" /> },
  { view: 'history', label: 'History & Insights', icon: <BarChart3 className="w-4 h-4" /> },
  { view: 'settings', label: 'Profile & Privacy', icon: <Settings className="w-4 h-4" /> },
];

function SentraAppContent() {
  const [view, setView] = useState<AppView>('landing');
  const viewRef = useRef<AppView>(view);
  viewRef.current = view;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Server capabilities
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Auth & mode state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Workspace data
  const [workspace, setWorkspace] = useState<WorkspaceState>({
    profile: null,
    contacts: [],
    journeys: [],
    emergencies: [],
    incidents: [],
    checkins: [],
    sharedJourneys: [],
    rescueRelays: [],
    rehearsals: [],
  });

  // Geolocation & emergency modal state
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [locationLabel, setLocationLabel] = useState(
    'Location permission not granted'
  );
  const [locationAccuracyMeters, setLocationAccuracyMeters] = useState<number | null>(
    null
  );
  const [locationCapturedAt, setLocationCapturedAt] = useState<string | null>(
    null
  );
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [discreetMode, setDiscreetMode] = useState(false);

  // Listen for Google Maps quota errors (Demo Key Specialization)
  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Probe server capabilities & Firestore connection
  useEffect(() => {
    testFirestoreConnection().catch(() => undefined);
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: { geminiConfigured?: boolean }) => {
        setGeminiAvailable(Boolean(d.geminiConfigured));
      })
      .catch(() => undefined);

    fetch('/api/client-config')
      .then((r) => r.json())
      .then((d: { mapsApiKey?: string }) => {
        if (d.mapsApiKey) setMapsApiKey(d.mapsApiKey);
      })
      .catch(() => undefined);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setIsDemoMode(false);
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to Firestore when signed in (with verified email)
  useEffect(() => {
    if (!firebaseUser || isDemoMode) return;
    if (!firebaseUser.emailVerified) return;

    const unsub = subscribeToUserWorkspace(
      firebaseUser.uid,
      firebaseUser.email,
      {
        onProfile: (profile) => {
          setWorkspace((prev) => ({ ...prev, profile }));
          if (profile) {
            setDiscreetMode(profile.discreetModeEnabled);
            if (!profile.onboardingComplete) {
              setView('onboarding');
            } else if (
              viewRef.current === 'auth' ||
              viewRef.current === 'onboarding'
            ) {
              setView('dashboard');
            }
          } else {
            setView('onboarding');
          }
        },
        onContacts: (contacts) => setWorkspace((prev) => ({ ...prev, contacts })),
        onJourneys: (journeys) => setWorkspace((prev) => ({ ...prev, journeys })),
        onEmergencies: (emergencies) =>
          setWorkspace((prev) => ({ ...prev, emergencies })),
        onIncidents: (incidents) =>
          setWorkspace((prev) => ({ ...prev, incidents })),
        onCheckins: (checkins) => setWorkspace((prev) => ({ ...prev, checkins })),
        onSharedJourneys: (sharedJourneys) =>
          setWorkspace((prev) => ({ ...prev, sharedJourneys })),
        onRescueRelays: (rescueRelays) =>
          setWorkspace((prev) => ({ ...prev, rescueRelays })),
        onRehearsals: (rehearsals) =>
          setWorkspace((prev) => ({ ...prev, rehearsals })),
      }
    );

    return () => unsub();
  }, [firebaseUser, isDemoMode]);

  const enterDemoMode = useCallback(() => {
    const loaded = loadLocalWorkspace();
    setIsDemoMode(true);
    setWorkspace(loaded);
    setDiscreetMode(Boolean(loaded.profile?.discreetModeEnabled));
    setView(loaded.profile?.onboardingComplete ? 'dashboard' : 'onboarding');
  }, []);

  const requestBrowserLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationLabel('Browser geolocation unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserCoords(coords);
        setLocationAccuracyMeters(
          typeof pos.coords.accuracy === 'number'
            ? Math.round(pos.coords.accuracy)
            : null
        );
        setLocationCapturedAt(new Date().toISOString());
        setLocationLabel(
          `Browser GPS (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
        );
      },
      () => {
        setLocationLabel('Location permission declined');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  const updateLocalWorkspace = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState) => {
      setWorkspace((prev) => {
        const next = updater(prev);
        saveLocalWorkspace(next);
        return next;
      });
    },
    []
  );

  // Derived active states
  const activeJourney =
    workspace.journeys.find(
      (j) =>
        j.status === 'active' ||
        j.status === 'attention_needed' ||
        j.status === 'escalated'
    ) || null;

  const activeEmergency =
    workspace.emergencies.find(
      (e) =>
        e.status === 'confirming' ||
        e.status === 'active' ||
        e.status === 'contacts_notified'
    ) || null;

  // Handlers supporting both Firebase & Local Demo Mode
  const handleOnboardingComplete = async (
    profileData: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>,
    draftContacts: Array<{
      name: string;
      relationship: string;
      phone: string;
      email: string;
    }>
  ) => {
    if (isDemoMode) {
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      const now = new Date().toISOString();
      const newContacts: TrustedContact[] = draftContacts.map((c) => ({
        id: generateSafeId('cnt'),
        ownerId: uid,
        name: c.name,
        relationship: c.relationship,
        phone: c.phone,
        email: c.email,
        notifyOnSos: true,
        notifyOnJourney: true,
        notifyOnMissedCheckIn: true,
        createdAt: now,
        updatedAt: now,
      }));
      updateLocalWorkspace((prev) => ({
        ...prev,
        profile: { ...profileData, uid, createdAt: now, updatedAt: now },
        contacts: newContacts.length > 0 ? newContacts : prev.contacts,
      }));
      setDiscreetMode(profileData.discreetModeEnabled);
      setView('dashboard');
      return;
    }

    if (!firebaseUser) return;
    await upsertUserProfileFS(
      firebaseUser.uid,
      profileData,
      !workspace.profile
    );
    for (const c of draftContacts) {
      await saveContactFS(firebaseUser.uid, {
        name: c.name,
        relationship: c.relationship,
        phone: c.phone,
        email: c.email,
        notifyOnSos: true,
        notifyOnJourney: true,
        notifyOnMissedCheckIn: true,
      });
    }
    setDiscreetMode(profileData.discreetModeEnabled);
    setView('dashboard');
  };

  const handleSaveProfile = async (
    updates: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>
  ) => {
    setDiscreetMode(updates.discreetModeEnabled);
    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        profile: prev.profile
          ? { ...prev.profile, ...updates, updatedAt: new Date().toISOString() }
          : null,
      }));
      return;
    }
    if (!firebaseUser) return;
    await upsertUserProfileFS(firebaseUser.uid, updates, false);
  };

  const handleSaveContact = async (
    contact: Omit<TrustedContact, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (isDemoMode) {
      const now = new Date().toISOString();
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      updateLocalWorkspace((prev) => {
        if (existingId) {
          return {
            ...prev,
            contacts: prev.contacts.map((c) =>
              c.id === existingId ? { ...c, ...contact, updatedAt: now } : c
            ),
          };
        }
        return {
          ...prev,
          contacts: [
            {
              ...contact,
              id: generateSafeId('cnt'),
              ownerId: uid,
              createdAt: now,
              updatedAt: now,
            },
            ...prev.contacts,
          ],
        };
      });
      return;
    }
    if (!firebaseUser) return;
    await saveContactFS(firebaseUser.uid, contact, existingId);
  };

  const handleDeleteContact = async (contactId: string) => {
    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        contacts: prev.contacts.filter((c) => c.id !== contactId),
      }));
      return;
    }
    if (!firebaseUser) return;
    await deleteContactFS(firebaseUser.uid, contactId);
  };

  const resolveLocationMode = (): LocationMode => {
    if (userCoords) return 'live_session';
    const lower = locationLabel.toLowerCase();
    if (
      lower.includes('not granted') ||
      lower.includes('declined') ||
      lower.includes('unavailable')
    ) {
      return 'unavailable';
    }
    return 'last_known';
  };

  const handleTriggerEmergency = async (
    triggerType: EmergencyTriggerType,
    isDiscreet: boolean,
    notes = '',
    customSelectedContactIds?: string[],
    openModal = true
  ) => {
    if (activeEmergency) {
      if (openModal) setEmergencyModalOpen(true);
      return;
    }
    const now = new Date().toISOString();
    const incidentCode = generateIncidentCode();
    const ownerName =
      workspace.profile?.fullName || firebaseUser?.displayName || 'SENTRA User';
    const locMode = resolveLocationMode();
    const capturedAt = locationCapturedAt || now;
    const selectedIds =
      customSelectedContactIds && customSelectedContactIds.length > 0
        ? customSelectedContactIds
        : workspace.contacts.filter((c) => c.notifyOnSos).map((c) => c.id);
    const chosenContacts = workspace.contacts.filter((c) =>
      selectedIds.includes(c.id)
    );
    const allowedEmails = chosenContacts
      .map((c) => c.email?.trim())
      .filter((email): email is string => Boolean(email));

    const contactResponses: RelayContactResponse[] = chosenContacts.map((c) => ({
      contactId: c.id,
      contactName: c.name,
      relationship: c.relationship,
      ...(c.email ? { contactEmail: c.email } : {}),
      deliveryStatus: 'pending',
      responseStatus: 'pending',
      updatedAt: now,
    }));

    const initialTimeline: RelayTimelineEntry[] = [
      {
        id: generateSafeId('tl'),
        eventType: 'activated',
        label: `Rescue Relay ${incidentCode} initiated (${triggerType.replace('_', ' ')})`,
        actor: ownerName,
        timestamp: now,
      },
      {
        id: generateSafeId('tl'),
        eventType: 'location_captured',
        label:
          locMode === 'unavailable'
            ? 'GPS unavailable · Saved location notice attached'
            : `Available location recorded: ${locationLabel}`,
        actor: 'SENTRA System',
        timestamp: capturedAt,
      },
    ];

    if (isDemoMode) {
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      const relayId =
        allowedEmails.length > 0 ? generateSafeId('rel') : undefined;
      const newEmg: EmergencyEvent = {
        id: generateSafeId('emg'),
        ownerId: uid,
        incidentCode,
        triggerType,
        status: 'confirming',
        isDiscreet,
        locationLabel,
        locationAccuracyMeters: locationAccuracyMeters ?? undefined,
        locationCapturedAt: capturedAt,
        locationMode: locMode,
        journeyId: activeJourney?.id,
        journeyDestination: activeJourney?.destination,
        journeyMode: activeJourney?.travelMode,
        notifiedCount: 0,
        selectedContactIds: selectedIds,
        contactResponses,
        timeline: initialTimeline,
        relayUpdates: [],
        relayShareCode: relayId,
        notes,
        createdAt: now,
        updatedAt: now,
      };
      const newRelay: RescueRelay | null = relayId
        ? {
            relayId,
            incidentCode,
            emergencyId: newEmg.id,
            ownerId: uid,
            ownerName,
            triggerType,
            status: 'confirming',
            locationLabel,
            locationAccuracyMeters: locationAccuracyMeters ?? undefined,
            locationCapturedAt: capturedAt,
            locationMode: locMode,
            journeySummary: activeJourney
              ? `${activeJourney.travelMode} -> ${activeJourney.destination}`
              : undefined,
            allowedContactEmails: allowedEmails,
            contactResponses,
            timeline: initialTimeline,
            relayUpdates: [],
            createdAt: now,
            updatedAt: now,
          }
        : null;

      updateLocalWorkspace((prev) => ({
        ...prev,
        emergencies: [newEmg, ...prev.emergencies],
        rescueRelays: newRelay
          ? [newRelay, ...prev.rescueRelays]
          : prev.rescueRelays,
      }));
      if (openModal) setEmergencyModalOpen(true);
      return;
    }

    if (!firebaseUser) return;
    await createEmergencyFS(firebaseUser.uid, ownerName, {
      incidentCode,
      triggerType,
      status: 'confirming',
      isDiscreet,
      locationLabel,
      locationAccuracyMeters: locationAccuracyMeters ?? undefined,
      locationCapturedAt: capturedAt,
      locationMode: locMode,
      journeyId: activeJourney?.id,
      journeyDestination: activeJourney?.destination,
      journeyMode: activeJourney?.travelMode,
      notifiedCount: 0,
      selectedContactIds: selectedIds,
      allowedContactEmails: allowedEmails,
      contactResponses,
      timeline: initialTimeline,
      notes,
    });
    if (openModal) setEmergencyModalOpen(true);
  };

  const handleConfirmEscalate = async (notes: string) => {
    if (!activeEmergency) return;
    const now = new Date().toISOString();
    const ownerName = workspace.profile?.fullName || 'SENTRA User';
    const nextTimeline: RelayTimelineEntry[] = [
      ...(activeEmergency.timeline || []),
      {
        id: generateSafeId('tl'),
        eventType: 'activated',
        label: 'Emergency escalation confirmed by user',
        actor: ownerName,
        timestamp: now,
      },
    ];

    if (isDemoMode) {
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      updateLocalWorkspace((prev) => ({
        ...prev,
        emergencies: prev.emergencies.map((e) =>
          e.id === activeEmergency.id
            ? {
                ...e,
                status: 'active',
                notes,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : e
        ),
        rescueRelays: prev.rescueRelays.map((r) =>
          r.emergencyId === activeEmergency.id
            ? { ...r, status: 'active', timeline: nextTimeline, updatedAt: now }
            : r
        ),
        checkins: [
          {
            id: generateSafeId('chk'),
            ownerId: uid,
            category: 'emergency_triggered',
            summary: `Emergency escalation confirmed (${activeEmergency.triggerType})`,
            createdAt: now,
          },
          ...prev.checkins,
        ],
      }));
      return;
    }
    if (!firebaseUser) return;
    await updateEmergencyFS(firebaseUser.uid, activeEmergency.id, {
      status: 'active',
      notes,
      timeline: nextTimeline,
      relayShareCode: activeEmergency.relayShareCode,
    });
    await logCheckInFS(
      firebaseUser.uid,
      'emergency_triggered',
      `Emergency escalation confirmed (${activeEmergency.triggerType})`
    );
  };

  const handleNotifyContacts = async (emergencyId: string) => {
    const target = workspace.emergencies.find((e) => e.id === emergencyId);
    const now = new Date().toISOString();
    const existingResponses = target?.contactResponses || [];
    const selectedContacts =
      existingResponses.length > 0
        ? existingResponses
        : workspace.contacts
            .filter((c) => c.notifyOnSos)
            .map((c) => ({
              contactId: c.id,
              contactName: c.name,
              relationship: c.relationship,
              ...(c.email ? { contactEmail: c.email } : {}),
              deliveryStatus: 'pending' as const,
              responseStatus: 'pending' as const,
              updatedAt: now,
            }));

    const updatedResponses: RelayContactResponse[] = selectedContacts.map((c) => ({
      ...c,
      deliveryStatus: isDemoMode ? 'simulated_queued' : 'shared_in_app',
      updatedAt: now,
    }));
    const nextTimeline: RelayTimelineEntry[] = [
      ...(target?.timeline || []),
      {
        id: generateSafeId('tl'),
        eventType: 'contacts_notified',
        label: isDemoMode
          ? `Simulated alerts queued for ${updatedResponses.length} contact(s)`
          : `In-app Rescue Relay shared with ${updatedResponses.length} contact(s)`,
        actor: 'SENTRA Rescue Relay',
        timestamp: now,
      },
    ];

    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        emergencies: prev.emergencies.map((e) =>
          e.id === emergencyId
            ? {
                ...e,
                status: 'contacts_notified',
                notifiedCount: updatedResponses.length,
                contactResponses: updatedResponses,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : e
        ),
        rescueRelays: prev.rescueRelays.map((r) =>
          r.emergencyId === emergencyId
            ? {
                ...r,
                status: 'contacts_notified',
                contactResponses: updatedResponses,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : r
        ),
      }));
      return;
    }
    if (!firebaseUser) return;
    await updateEmergencyFS(firebaseUser.uid, emergencyId, {
      status: 'contacts_notified',
      notifiedCount: updatedResponses.length,
      contactResponses: updatedResponses,
      timeline: nextTimeline,
      relayShareCode: target?.relayShareCode,
    });
  };

  const handleConfirmAndNotifyRelay = async (
    emergency: EmergencyEvent,
    selectedIds: string[],
    notes?: string
  ) => {
    const now = new Date().toISOString();
    const ownerName = workspace.profile?.fullName || 'SENTRA User';
    const chosenContacts = workspace.contacts.filter((c) =>
      selectedIds.includes(c.id)
    );
    const updatedResponses: RelayContactResponse[] = chosenContacts.map((c) => {
      const existing = (emergency.contactResponses || []).find(
        (r) => r.contactId === c.id
      );
      return {
        contactId: c.id,
        contactName: c.name,
        relationship: c.relationship,
        ...(c.email ? { contactEmail: c.email } : {}),
        deliveryStatus: isDemoMode ? 'simulated_queued' : 'shared_in_app',
        responseStatus: existing?.responseStatus || 'pending',
        updatedAt: now,
        ...(existing?.note ? { note: existing.note } : {}),
      };
    });

    const nextTimeline: RelayTimelineEntry[] = [
      ...(emergency.timeline || []),
      {
        id: generateSafeId('tl'),
        eventType: 'contacts_notified',
        label: isDemoMode
          ? `Confirmed alert · Simulated notification queued for ${updatedResponses.length} contact(s)`
          : `Confirmed alert · Shared Rescue Relay with ${updatedResponses.length} contact(s)`,
        actor: ownerName,
        timestamp: now,
      },
    ];

    if (isDemoMode) {
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      updateLocalWorkspace((prev) => ({
        ...prev,
        emergencies: prev.emergencies.map((e) =>
          e.id === emergency.id
            ? {
                ...e,
                status: 'contacts_notified',
                notes: notes ?? e.notes,
                selectedContactIds: selectedIds,
                notifiedCount: updatedResponses.length,
                contactResponses: updatedResponses,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : e
        ),
        rescueRelays: prev.rescueRelays.map((r) =>
          r.emergencyId === emergency.id
            ? {
                ...r,
                status: 'contacts_notified',
                contactResponses: updatedResponses,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : r
        ),
        checkins: [
          {
            id: generateSafeId('chk'),
            ownerId: uid,
            category: 'emergency_triggered',
            summary: `Rescue Relay ${emergency.incidentCode || emergency.id} confirmed & shared`,
            createdAt: now,
          },
          ...prev.checkins,
        ],
      }));
      return;
    }

    if (!firebaseUser) return;
    await updateEmergencyFS(firebaseUser.uid, emergency.id, {
      status: 'contacts_notified',
      notes: notes ?? emergency.notes,
      selectedContactIds: selectedIds,
      notifiedCount: updatedResponses.length,
      contactResponses: updatedResponses,
      timeline: nextTimeline,
      relayShareCode: emergency.relayShareCode,
    });
    await logCheckInFS(
      firebaseUser.uid,
      'emergency_triggered',
      `Rescue Relay ${emergency.incidentCode || emergency.id} confirmed & shared`
    );
  };

  const handleRelayContactResponse = async (
    emergency: EmergencyEvent,
    contactId: string,
    status: ContactResponseStatus,
    note?: string
  ) => {
    const now = new Date().toISOString();
    const applied = applyContactResponseToRelayState(
      emergency.contactResponses || [],
      emergency.timeline || [],
      emergency.primaryResponderName,
      contactId,
      status,
      note
    );

    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        emergencies: prev.emergencies.map((e) =>
          e.id === emergency.id
            ? {
                ...e,
                contactResponses: applied.contactResponses,
                timeline: applied.timeline,
                primaryResponderName: applied.primaryResponderName,
                updatedAt: now,
              }
            : e
        ),
        rescueRelays: prev.rescueRelays.map((r) =>
          r.emergencyId === emergency.id
            ? {
                ...r,
                contactResponses: applied.contactResponses,
                timeline: applied.timeline,
                primaryResponderName: applied.primaryResponderName,
                updatedAt: now,
              }
            : r
        ),
      }));
      return;
    }

    if (!firebaseUser) return;
    await updateEmergencyFS(firebaseUser.uid, emergency.id, {
      status: emergency.status,
      contactResponses: applied.contactResponses,
      timeline: applied.timeline,
      primaryResponderName: applied.primaryResponderName || '',
      relayShareCode: emergency.relayShareCode,
    });
  };

  const handleRespondAsAuthorizedContact = async (
    relay: RescueRelay,
    status: ContactResponseStatus,
    note?: string
  ) => {
    const now = new Date().toISOString();
    const userEmailLower = (
      workspace.profile?.email ||
      firebaseUser?.email ||
      ''
    ).toLowerCase();
    const matched =
      relay.contactResponses.find(
        (c) => c.contactEmail?.toLowerCase() === userEmailLower
      ) || relay.contactResponses[0];
    if (!matched) return;

    const applied = applyContactResponseToRelayState(
      relay.contactResponses,
      relay.timeline,
      relay.primaryResponderName,
      matched.contactId,
      status,
      note
    );

    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        rescueRelays: prev.rescueRelays.map((r) =>
          r.relayId === relay.relayId
            ? {
                ...r,
                contactResponses: applied.contactResponses,
                timeline: applied.timeline,
                primaryResponderName: applied.primaryResponderName,
                updatedAt: now,
              }
            : r
        ),
        emergencies: prev.emergencies.map((e) =>
          e.id === relay.emergencyId
            ? {
                ...e,
                contactResponses: applied.contactResponses,
                timeline: applied.timeline,
                primaryResponderName: applied.primaryResponderName,
                updatedAt: now,
              }
            : e
        ),
      }));
      return;
    }

    await respondToRescueRelayFS(relay.relayId, {
      contactResponses: applied.contactResponses,
      timeline: applied.timeline,
      primaryResponderName: applied.primaryResponderName,
    });
  };

  const handlePostRelayUpdate = async (
    emergency: EmergencyEvent,
    message: string
  ) => {
    const now = new Date().toISOString();
    const authorName = workspace.profile?.fullName || 'SENTRA User';
    const newUpdate: RelayActivityUpdate = {
      id: generateSafeId('upd'),
      authorName,
      message: message.slice(0, 400),
      createdAt: now,
    };
    const nextUpdates = [...(emergency.relayUpdates || []), newUpdate];
    const nextTimeline: RelayTimelineEntry[] = [
      ...(emergency.timeline || []),
      {
        id: generateSafeId('tl'),
        eventType: 'contact_update',
        label: `Update from ${authorName}: ${message.slice(0, 140)}`,
        actor: authorName,
        timestamp: now,
      },
    ];

    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        emergencies: prev.emergencies.map((e) =>
          e.id === emergency.id
            ? {
                ...e,
                relayUpdates: nextUpdates,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : e
        ),
        rescueRelays: prev.rescueRelays.map((r) =>
          r.emergencyId === emergency.id
            ? {
                ...r,
                relayUpdates: nextUpdates,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : r
        ),
      }));
      return;
    }

    if (!firebaseUser) return;
    await updateEmergencyFS(firebaseUser.uid, emergency.id, {
      status: emergency.status,
      relayUpdates: nextUpdates,
      timeline: nextTimeline,
      relayShareCode: emergency.relayShareCode,
    });
  };

  const handlePostSharedRelayUpdate = async (
    relay: RescueRelay,
    message: string
  ) => {
    const now = new Date().toISOString();
    const authorName = workspace.profile?.fullName || 'Trusted Contact';
    const newUpdate: RelayActivityUpdate = {
      id: generateSafeId('upd'),
      authorName,
      message: message.slice(0, 400),
      createdAt: now,
    };
    const nextUpdates = [...(relay.relayUpdates || []), newUpdate];
    const nextTimeline: RelayTimelineEntry[] = [
      ...relay.timeline,
      {
        id: generateSafeId('tl'),
        eventType: 'contact_update',
        label: `${authorName}: ${message.slice(0, 140)}`,
        actor: authorName,
        timestamp: now,
      },
    ];

    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        rescueRelays: prev.rescueRelays.map((r) =>
          r.relayId === relay.relayId
            ? {
                ...r,
                relayUpdates: nextUpdates,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : r
        ),
        emergencies: prev.emergencies.map((e) =>
          e.id === relay.emergencyId
            ? {
                ...e,
                relayUpdates: nextUpdates,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : e
        ),
      }));
      return;
    }

    await respondToRescueRelayFS(relay.relayId, {
      contactResponses: relay.contactResponses,
      timeline: nextTimeline,
      relayUpdates: nextUpdates,
      primaryResponderName: relay.primaryResponderName,
    });
  };

  const handleRefreshLocationOnEmergency = async (emergency: EmergencyEvent) => {
    requestBrowserLocation();
    const now = new Date().toISOString();
    const locMode = resolveLocationMode();
    const nextTimeline: RelayTimelineEntry[] = [
      ...(emergency.timeline || []),
      {
        id: generateSafeId('tl'),
        eventType: 'location_captured',
        label: `Location refreshed: ${locationLabel}`,
        actor: 'SENTRA System',
        timestamp: now,
      },
    ];

    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        emergencies: prev.emergencies.map((e) =>
          e.id === emergency.id
            ? {
                ...e,
                locationLabel,
                locationAccuracyMeters: locationAccuracyMeters ?? undefined,
                locationCapturedAt: now,
                locationMode: locMode,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : e
        ),
        rescueRelays: prev.rescueRelays.map((r) =>
          r.emergencyId === emergency.id
            ? {
                ...r,
                locationLabel,
                locationAccuracyMeters: locationAccuracyMeters ?? undefined,
                locationCapturedAt: now,
                locationMode: locMode,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : r
        ),
      }));
      return;
    }

    if (!firebaseUser) return;
    await updateEmergencyFS(firebaseUser.uid, emergency.id, {
      status: emergency.status,
      locationLabel,
      locationAccuracyMeters: locationAccuracyMeters ?? undefined,
      locationCapturedAt: now,
      locationMode: locMode,
      timeline: nextTimeline,
      relayShareCode: emergency.relayShareCode,
    });
  };

  const handleResolveEmergency = async (emergencyId: string, notes: string) => {
    const target = workspace.emergencies.find((e) => e.id === emergencyId);
    const now = new Date().toISOString();
    const ownerName = workspace.profile?.fullName || 'SENTRA User';
    const nextTimeline: RelayTimelineEntry[] = [
      ...(target?.timeline || []),
      {
        id: generateSafeId('tl'),
        eventType: 'resolved',
        label: 'User confirmed safe · Emergency closed and archived',
        actor: ownerName,
        timestamp: now,
      },
    ];

    if (isDemoMode) {
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      updateLocalWorkspace((prev) => ({
        ...prev,
        emergencies: prev.emergencies.map((e) =>
          e.id === emergencyId
            ? {
                ...e,
                status: 'resolved',
                notes,
                timeline: nextTimeline,
                updatedAt: now,
              }
            : e
        ),
        rescueRelays: prev.rescueRelays.map((r) =>
          r.emergencyId === emergencyId
            ? {
                ...r,
                status: 'resolved',
                timeline: nextTimeline,
                updatedAt: now,
              }
            : r
        ),
        checkins: [
          {
            id: generateSafeId('chk'),
            ownerId: uid,
            category: 'emergency_resolved',
            summary: 'Emergency escalation marked safe and resolved',
            createdAt: now,
          },
          ...prev.checkins,
        ],
      }));
      setEmergencyModalOpen(false);
      return;
    }
    if (!firebaseUser) return;
    await updateEmergencyFS(firebaseUser.uid, emergencyId, {
      status: 'resolved',
      notes,
      timeline: nextTimeline,
      relayShareCode: target?.relayShareCode,
    });
    await logCheckInFS(
      firebaseUser.uid,
      'emergency_resolved',
      'Emergency escalation marked safe and resolved'
    );
    setEmergencyModalOpen(false);
  };

  const handleCancelEmergency = async (emergencyId: string) => {
    const target = workspace.emergencies.find((e) => e.id === emergencyId);
    const now = new Date().toISOString();
    const ownerName = workspace.profile?.fullName || 'SENTRA User';
    const nextTimeline: RelayTimelineEntry[] = [
      ...(target?.timeline || []),
      {
        id: generateSafeId('tl'),
        eventType: 'cancelled',
        label: 'Alert cancelled · User confirmed safe',
        actor: ownerName,
        timestamp: now,
      },
    ];

    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        emergencies: prev.emergencies.map((e) =>
          e.id === emergencyId
            ? {
                ...e,
                status: 'cancelled',
                timeline: nextTimeline,
                updatedAt: now,
              }
            : e
        ),
        rescueRelays: prev.rescueRelays.map((r) =>
          r.emergencyId === emergencyId
            ? {
                ...r,
                status: 'cancelled',
                timeline: nextTimeline,
                updatedAt: now,
              }
            : r
        ),
      }));
      setEmergencyModalOpen(false);
      return;
    }
    if (!firebaseUser) return;
    await updateEmergencyFS(firebaseUser.uid, emergencyId, {
      status: 'cancelled',
      timeline: nextTimeline,
      relayShareCode: target?.relayShareCode,
    });
    setEmergencyModalOpen(false);
  };

  const handleStartJourney = async (input: {
    destination: string;
    originLabel: string;
    travelMode: TravelMode;
    expectedArrivalAt: string;
    isSimulated: boolean;
    sharedWithContactIds: string[];
    checkInIntervalMins: number;
    routeSummary?: string;
  }) => {
    const allowedEmails = workspace.contacts
      .filter((c) => input.sharedWithContactIds.includes(c.id) && c.email)
      .map((c) => c.email!);

    if (isDemoMode) {
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      const now = new Date().toISOString();
      const shareCode = generateShareCode();
      const newJourney: Journey = {
        id: generateSafeId('jrn'),
        ownerId: uid,
        destination: input.destination,
        originLabel: input.originLabel,
        travelMode: input.travelMode,
        expectedArrivalAt: input.expectedArrivalAt,
        status: 'active',
        isSimulated: input.isSimulated,
        shareCode,
        sharedWithContactIds: input.sharedWithContactIds,
        checkInIntervalMins: input.checkInIntervalMins,
        lastCheckInLabel: `Started at ${new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })}`,
        detectedEventType: 'none',
        routeSummary: input.routeSummary,
        createdAt: now,
        updatedAt: now,
      };
      const newShared: SharedJourney = {
        shareCode,
        ownerId: uid,
        ownerName: workspace.profile?.fullName || 'SENTRA User',
        destination: input.destination,
        travelMode: input.travelMode,
        status: 'active',
        emergencyActive: false,
        lastLocationLabel: input.originLabel,
        lastCheckInLabel: 'Journey started',
        expectedArrivalAt: input.expectedArrivalAt,
        isSimulated: input.isSimulated,
        allowedContactEmails: allowedEmails,
        updatedAt: now,
      };
      updateLocalWorkspace((prev) => ({
        ...prev,
        journeys: [newJourney, ...prev.journeys],
        sharedJourneys: [newShared, ...prev.sharedJourneys],
        checkins: [
          {
            id: generateSafeId('chk'),
            ownerId: uid,
            category: 'journey_started',
            summary: `Started ${input.isSimulated ? 'demonstration ' : ''}journey to ${input.destination}`,
            createdAt: now,
          },
          ...prev.checkins,
        ],
      }));
      return;
    }

    if (!firebaseUser) return;
    await createJourneyFS(
      firebaseUser.uid,
      workspace.profile?.fullName || firebaseUser.displayName || 'SENTRA User',
      { ...input, allowedContactEmails: allowedEmails }
    );
  };

  const handleCheckInSafe = async (journey: Journey) => {
    const label = `Safe check-in at ${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    if (isDemoMode) {
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      const now = new Date().toISOString();
      updateLocalWorkspace((prev) => ({
        ...prev,
        journeys: prev.journeys.map((j) =>
          j.id === journey.id
            ? {
                ...j,
                status: 'active',
                detectedEventType: 'none',
                detectedEventMessage: '',
                lastCheckInLabel: label,
                updatedAt: now,
              }
            : j
        ),
        sharedJourneys: prev.sharedJourneys.map((s) =>
          s.shareCode === journey.shareCode
            ? { ...s, status: 'active', lastCheckInLabel: label, updatedAt: now }
            : s
        ),
        checkins: [
          {
            id: generateSafeId('chk'),
            ownerId: uid,
            category: 'checkin_safe',
            summary: `Confirmed safe check-in during journey to ${journey.destination}`,
            createdAt: now,
          },
          ...prev.checkins,
        ],
      }));
      return;
    }
    if (!firebaseUser) return;
    await updateJourneyFS(firebaseUser.uid, journey, {
      status: 'active',
      detectedEventType: 'none',
      detectedEventMessage: '',
      lastCheckInLabel: label,
    });
    await logCheckInFS(
      firebaseUser.uid,
      'checkin_safe',
      `Confirmed safe check-in during journey to ${journey.destination}`
    );
  };

  const handleConfirmArrival = async (journey: Journey) => {
    const label = `Arrived safely at ${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    if (isDemoMode) {
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      const now = new Date().toISOString();
      updateLocalWorkspace((prev) => ({
        ...prev,
        journeys: prev.journeys.map((j) =>
          j.id === journey.id
            ? {
                ...j,
                status: 'arrived_safely',
                detectedEventType: 'none',
                lastCheckInLabel: label,
                updatedAt: now,
              }
            : j
        ),
        sharedJourneys: prev.sharedJourneys.map((s) =>
          s.shareCode === journey.shareCode
            ? {
                ...s,
                status: 'arrived_safely',
                lastCheckInLabel: label,
                updatedAt: now,
              }
            : s
        ),
        checkins: [
          {
            id: generateSafeId('chk'),
            ownerId: uid,
            category: 'journey_arrived',
            summary: `Confirmed safe arrival at ${journey.destination}`,
            createdAt: now,
          },
          ...prev.checkins,
        ],
      }));
      return;
    }
    if (!firebaseUser) return;
    await updateJourneyFS(firebaseUser.uid, journey, {
      status: 'arrived_safely',
      detectedEventType: 'none',
      lastCheckInLabel: label,
    });
    await logCheckInFS(
      firebaseUser.uid,
      'journey_arrived',
      `Confirmed safe arrival at ${journey.destination}`
    );
  };

  const handleTriggerJourneyEvent = async (
    journey: Journey,
    eventType: DetectedJourneyEvent,
    message: string
  ) => {
    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        journeys: prev.journeys.map((j) =>
          j.id === journey.id
            ? {
                ...j,
                status: 'attention_needed',
                detectedEventType: eventType,
                detectedEventMessage: message,
                updatedAt: new Date().toISOString(),
              }
            : j
        ),
      }));
      return;
    }
    if (!firebaseUser) return;
    await updateJourneyFS(firebaseUser.uid, journey, {
      status: 'attention_needed',
      detectedEventType: eventType,
      detectedEventMessage: message,
    });
  };

  const handleCreateIncident = async (
    input: Omit<
      IncidentReport,
      'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'localAttachments'
    >
  ) => {
    if (isDemoMode) {
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      const now = new Date().toISOString();
      const newInc: IncidentReport = {
        ...input,
        id: generateSafeId('inc'),
        ownerId: uid,
        createdAt: now,
        updatedAt: now,
      };
      updateLocalWorkspace((prev) => ({
        ...prev,
        incidents: [newInc, ...prev.incidents],
        checkins: [
          {
            id: generateSafeId('chk'),
            ownerId: uid,
            category: 'incident_logged',
            summary: `Documented incident: ${input.title}`,
            createdAt: now,
          },
          ...prev.checkins,
        ],
      }));
      return;
    }
    if (!firebaseUser) return;
    await createIncidentFS(firebaseUser.uid, input);
  };

  const handleUpdateIncident = async (
    incidentId: string,
    updates: Partial<{
      title: string;
      category: IncidentCategory;
      description: string;
      occurredAt: string;
      locationLabel: string;
      peopleInvolved: string;
      severity: IncidentReport['severity'];
      notes: string;
      attachmentNames: string[];
      evidenceItems: EvidenceTimelineItem[];
      aiSummary: AftercareStructuredSummary;
      status: IncidentReport['status'];
    }>
  ) => {
    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        incidents: prev.incidents.map((i) =>
          i.id === incidentId
            ? { ...i, ...updates, updatedAt: new Date().toISOString() }
            : i
        ),
      }));
      return;
    }
    if (!firebaseUser) return;
    await updateIncidentFS(firebaseUser.uid, incidentId, updates);
  };

  const handleToggleIncidentStatus = async (incident: IncidentReport) => {
    const nextStatus = incident.status === 'resolved' ? 'open' : 'resolved';
    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        incidents: prev.incidents.map((i) =>
          i.id === incident.id
            ? { ...i, status: nextStatus, updatedAt: new Date().toISOString() }
            : i
        ),
      }));
      return;
    }
    if (!firebaseUser) return;
    await updateIncidentStatusFS(firebaseUser.uid, incident.id, nextStatus);
  };

  const handleDeleteIncident = async (incidentId: string) => {
    if (isDemoMode) {
      updateLocalWorkspace((prev) => ({
        ...prev,
        incidents: prev.incidents.filter((i) => i.id !== incidentId),
      }));
      return;
    }
    if (!firebaseUser) return;
    await deleteIncidentFS(firebaseUser.uid, incidentId);
  };

  const handleCompleteRehearsal = async (
    input: Omit<SafetyRehearsal, 'id' | 'ownerId' | 'createdAt'>
  ) => {
    if (isDemoMode) {
      const uid = workspace.profile?.uid || 'demo-elena-rostova';
      const now = new Date().toISOString();
      const newReh: SafetyRehearsal = {
        ...input,
        id: generateSafeId('reh'),
        ownerId: uid,
        createdAt: now,
      };
      updateLocalWorkspace((prev) => ({
        ...prev,
        rehearsals: [newReh, ...prev.rehearsals],
        checkins: [
          {
            id: generateSafeId('chk'),
            ownerId: uid,
            category: 'rehearsal_completed',
            summary: `Completed rehearsal: ${input.scenarioTitle}`,
            createdAt: now,
          },
          ...prev.checkins,
        ],
      }));
      return;
    }
    if (!firebaseUser) return;
    await createRehearsalFS(firebaseUser.uid, input);
  };

  const handleLookupShareCode = async (code: string) => {
    if (isDemoMode) {
      return (
        workspace.sharedJourneys.find(
          (s) => s.shareCode.toUpperCase() === code.toUpperCase()
        ) || null
      );
    }
    return lookupSharedJourneyFS(code);
  };

  const handleAIAction = (action: AIActionKey) => {
    if (action === 'activate_sos') {
      handleTriggerEmergency('ai_escalation', discreetMode);
    } else if (action === 'find_safe_exit') {
      setView('safe-exit');
    } else if (action === 'start_journey' || action === 'share_location') {
      requestBrowserLocation();
      setView('journey');
    } else if (action === 'document_incident') {
      setView('evidence');
    } else if (action === 'contact_circle') {
      setView('trusted-circle');
    }
  };

  const handleExportAllData = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentra-records-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSignOut = async () => {
    if (isDemoMode) {
      setIsDemoMode(false);
      setView('landing');
      return;
    }
    await signOut(auth);
    setView('landing');
  };

  // Quota banner (Case A Demo Key)
  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  // Route rendering
  if (view === 'landing') {
    return (
      <>
        {quotaBanner}
        <LandingPage
          onEnterApp={() => {
            if (firebaseUser || isDemoMode) {
              setView('dashboard');
            } else {
              setView('auth');
            }
          }}
          onEnterDemo={enterDemoMode}
        />
      </>
    );
  }

  if (!authReady && !isDemoMode) {
    return (
      <div className="min-h-screen bg-[#080B16] flex items-center justify-center text-sm text-[#94A3B8]">
        Initializing SENTRA...
      </div>
    );
  }

  // Handle unverified Email/Password Firebase session cleanly
  if (firebaseUser && !firebaseUser.emailVerified && !isDemoMode) {
    return (
      <div className="min-h-screen bg-[#080B16] text-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-white/10 bg-[#101629] p-8 space-y-5">
          <h1 className="font-display text-xl font-bold text-white">
            Verify Your Email Address
          </h1>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            For security, please click the verification link sent to{' '}
            <strong className="text-white">{firebaseUser.email}</strong>, then
            refresh this page. Or continue immediately in Local Demonstration
            Mode.
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
            >
              I Have Verified · Continue
            </button>
            <button
              type="button"
              onClick={() => sendEmailVerification(firebaseUser)}
              className="py-2.5 rounded-xl border border-white/15 text-xs text-white cursor-pointer"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={enterDemoMode}
              className="py-2.5 rounded-xl border border-[#22D3EE]/40 text-xs text-[#22D3EE] cursor-pointer"
            >
              Enter Local Demonstration Mode Instead
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="text-xs text-[#94A3B8] hover:text-white pt-1 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'auth' || (!firebaseUser && !isDemoMode)) {
    return (
      <>
        {quotaBanner}
        <AuthView
          onBackToLanding={() => setView('landing')}
          onEnterDemoMode={enterDemoMode}
        />
      </>
    );
  }

  if (view === 'onboarding' || !workspace.profile?.onboardingComplete) {
    return (
      <>
        {quotaBanner}
        <OnboardingView
          initialName={
            workspace.profile?.fullName || firebaseUser?.displayName || ''
          }
          initialEmail={workspace.profile?.email || firebaseUser?.email || ''}
          isDemo={isDemoMode}
          onComplete={handleOnboardingComplete}
        />
      </>
    );
  }

  const userName = workspace.profile.fullName;
  const mapsEnabled = Boolean(mapsApiKey);

  const appShell = (
    <div className="min-h-screen bg-[#080B16] text-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-white/10 bg-[#080B16] p-5 justify-between sticky top-0 h-screen">
        <div className="space-y-5 flex-1 min-h-0 flex flex-col">
          <div className="flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setView('landing')}
              className="font-display text-lg font-bold text-white flex items-center gap-2 cursor-pointer"
            >
              <Shield className="w-5 h-5 text-[#8B5CF6]" />
              SENTRA
            </button>
            <span className="text-[11px] font-mono text-[#94A3B8]">
              {isDemoMode ? 'Demo' : 'Live'}
            </span>
          </div>

          <nav className="space-y-1 overflow-y-auto pr-1">
            {NAV_ITEMS.map((item) => {
              const active = view === item.view;
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => setView(item.view)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#8B5CF6]/20 text-white border border-[#8B5CF6]/40'
                      : 'text-[#94A3B8] hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <span className={active ? 'text-[#22D3EE]' : ''}>
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/10 shrink-0">
          {isDemoMode && (
            <div className="rounded-xl border border-[#22D3EE]/30 bg-[#22D3EE]/10 p-3 text-[11px] text-[#22D3EE] leading-relaxed">
              Local Demonstration Mode · Data saved in browser only.
            </div>
          )}
          <div className="text-xs text-[#94A3B8] truncate">{userName}</div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {quotaBanner}

        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080B16]/90 backdrop-blur-md px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-lg border border-white/10 text-white cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-bold text-white truncate">
                Welcome back, {userName}
              </h1>
              <p className="text-[11px] text-[#94A3B8] hidden sm:block truncate">
                {activeEmergency
                  ? 'Emergency Escalation Active'
                  : activeJourney
                    ? `Active Journey to ${activeJourney.destination}`
                    : 'Beyond SOS. Beyond Safety.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDiscreetMode(!discreetMode)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/10 bg-[#101629] hover:border-[#8B5CF6] text-xs font-medium text-[#CBD5E1] cursor-pointer whitespace-nowrap"
              title="Toggle low-visibility discreet controls"
            >
              {discreetMode ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-[#8B5CF6]" />
                  Discreet On
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-[#94A3B8]" />
                  Discreet Off
                </>
              )}
            </button>

            <HoldSosButton
              compact
              discreetMode={discreetMode}
              onActivate={(isDiscreet) =>
                handleTriggerEmergency(
                  isDiscreet ? 'discreet_sos' : 'manual_sos',
                  isDiscreet
                )
              }
            />
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-white/10 bg-[#101629] px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => {
                  setView(item.view);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium ${
                  view === item.view
                    ? 'bg-[#8B5CF6]/20 text-white'
                    : 'text-[#94A3B8]'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        )}

        {/* Active Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {view === 'dashboard' && (
            <OverviewDashboard
              userName={userName}
              activeJourney={activeJourney}
              activeEmergency={activeEmergency}
              contacts={workspace.contacts}
              incidents={workspace.incidents}
              checkins={workspace.checkins}
              discreetMode={discreetMode}
              locationLabel={locationLabel}
              onNavigate={setView}
              onTriggerSos={(isDiscreet) =>
                handleTriggerEmergency(
                  isDiscreet ? 'discreet_sos' : 'manual_sos',
                  isDiscreet
                )
              }
              onOpenEmergencyModal={() => setEmergencyModalOpen(true)}
              onQuickCheckIn={handleCheckInSafe}
            />
          )}

          {view === 'rescue-relay' && (
            <RescueRelayModule
              emergencies={workspace.emergencies}
              activeEmergency={activeEmergency}
              sharedRelays={workspace.rescueRelays}
              contacts={workspace.contacts}
              activeJourney={activeJourney}
              currentLocationLabel={locationLabel}
              currentAccuracyMeters={locationAccuracyMeters}
              currentLocationCapturedAt={locationCapturedAt}
              locationHasGps={Boolean(userCoords)}
              isDemo={isDemoMode}
              discreetMode={discreetMode}
              userName={userName}
              userEmail={workspace.profile.email}
              onRequestLocation={requestBrowserLocation}
              onActivateRelay={async (input) => {
                await handleTriggerEmergency(
                  input.triggerType,
                  input.isDiscreet,
                  input.notes,
                  input.selectedContactIds,
                  false
                );
              }}
              onConfirmAndNotify={handleConfirmAndNotifyRelay}
              onCancelEmergency={handleCancelEmergency}
              onContactResponse={handleRelayContactResponse}
              onRespondAsAuthorizedContact={handleRespondAsAuthorizedContact}
              onPostRelayUpdate={handlePostRelayUpdate}
              onPostSharedRelayUpdate={handlePostSharedRelayUpdate}
              onResolveEmergency={handleResolveEmergency}
              onRefreshLocationOnEmergency={handleRefreshLocationOnEmergency}
            />
          )}

          {view === 'companion' && (
            <AICompanionModule
              activeJourney={activeJourney}
              trustedContactsCount={workspace.contacts.length}
              locationAvailable={Boolean(userCoords)}
              discreetMode={discreetMode}
              geminiAvailable={geminiAvailable}
              onAction={handleAIAction}
            />
          )}

          {view === 'journey' && (
            <JourneyGuardianModule
              activeJourney={activeJourney}
              contacts={workspace.contacts}
              mapsEnabled={mapsEnabled}
              userCoords={userCoords}
              onRequestLocation={requestBrowserLocation}
              onStartJourney={handleStartJourney}
              onCheckInSafe={handleCheckInSafe}
              onConfirmArrival={handleConfirmArrival}
              onTriggerEvent={handleTriggerJourneyEvent}
              onDismissEvent={handleCheckInSafe}
              onEscalateEmergency={(type, notes) =>
                handleTriggerEmergency(type, discreetMode, notes)
              }
              onOpenTrustedCircle={() => setView('trusted-circle')}
            />
          )}

          {view === 'safe-exit' && (
            <SafeExitModule
              mapsEnabled={mapsEnabled}
              userCoords={userCoords}
              onRequestLocation={requestBrowserLocation}
            />
          )}

          {view === 'evidence' && (
            <EvidenceGuardianModule
              incidents={workspace.incidents}
              isDemo={isDemoMode}
              currentLocationLabel={locationLabel}
              onCreateIncident={handleCreateIncident}
              onToggleStatus={handleToggleIncidentStatus}
              onDeleteIncident={handleDeleteIncident}
            />
          )}

          {view === 'aftercare' && (
            <AftercareModule
              incidents={workspace.incidents}
              isDemo={isDemoMode}
              geminiAvailable={geminiAvailable}
              currentLocationLabel={locationLabel}
              onCreateIncident={handleCreateIncident}
              onUpdateIncident={handleUpdateIncident}
              onDeleteIncident={handleDeleteIncident}
              onOpenCompanion={() => setView('companion')}
            />
          )}

          {view === 'safety-rehearsal' && (
            <SafetyRehearsalModule
              rehearsals={workspace.rehearsals}
              activeJourney={activeJourney}
              isDemo={isDemoMode}
              geminiAvailable={geminiAvailable}
              onCompleteRehearsal={handleCompleteRehearsal}
              onNavigate={setView}
            />
          )}

          {view === 'trusted-circle' && (
            <TrustedCircleModule
              contacts={workspace.contacts}
              journeys={workspace.journeys}
              sharedJourneys={workspace.sharedJourneys}
              isDemo={isDemoMode}
              onSaveContact={handleSaveContact}
              onDeleteContact={handleDeleteContact}
              onLookupShareCode={handleLookupShareCode}
            />
          )}

          {view === 'history' && (
            <HistoryAnalyticsModule
              journeys={workspace.journeys}
              emergencies={workspace.emergencies}
              incidents={workspace.incidents}
              checkins={workspace.checkins}
            />
          )}

          {view === 'settings' && (
            <ProfileSettingsModule
              profile={workspace.profile}
              isDemo={isDemoMode}
              onSaveProfile={handleSaveProfile}
              onResetDemo={
                isDemoMode
                  ? () => setWorkspace(resetLocalWorkspace())
                  : undefined
              }
              onExportAllData={handleExportAllData}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Quick Nav (compact <=15% height) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-white/10 bg-[#080B16]/95 backdrop-blur-md grid grid-cols-5 h-14">
        {(
          [
            ['dashboard', 'Home', LayoutDashboard],
            ['rescue-relay', 'Relay', Radio],
            ['companion', 'AI', MessageSquare],
            ['journey', 'Journey', Navigation],
            ['safety-rehearsal', 'Rehearse', BookOpenCheck],
          ] as const
        ).map(([v, label, Icon]) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === v ? 'text-[#22D3EE]' : 'text-[#94A3B8]'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* Emergency Escalation Modal */}
      {emergencyModalOpen && (
        <EmergencyWorkflowModal
          activeEmergency={activeEmergency}
          contacts={workspace.contacts}
          currentLocationLabel={locationLabel}
          isDemo={isDemoMode}
          onConfirmEscalate={handleConfirmEscalate}
          onNotifyContacts={handleNotifyContacts}
          onResolve={handleResolveEmergency}
          onCancel={handleCancelEmergency}
          onOpenSafeExit={() => setView('safe-exit')}
          onOpenRescueRelay={() => setView('rescue-relay')}
          onCloseModal={() => setEmergencyModalOpen(false)}
        />
      )}
    </div>
  );

  if (mapsApiKey) {
    return (
      <APIProvider
        apiKey={mapsApiKey}
        libraries={['places', 'routes', 'marker']}
      >
        {appShell}
      </APIProvider>
    );
  }

  return appShell;
}

export default function App() {
  return (
    <ErrorBoundary>
      <SentraAppContent />
    </ErrorBoundary>
  );
}
