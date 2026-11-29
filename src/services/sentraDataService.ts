import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEMO_CHECKINS,
  DEMO_CONTACTS,
  DEMO_EMERGENCIES,
  DEMO_INCIDENTS,
  DEMO_JOURNEYS,
  DEMO_PROFILE,
  DEMO_REHEARSALS,
  DEMO_RESCUE_RELAYS,
  DEMO_SHARED_JOURNEYS,
  DEMO_USER_ID,
} from '../data/demoSeed';
import type {
  AftercareStructuredSummary,
  CheckInCategory,
  ContactResponseStatus,
  DetectedJourneyEvent,
  EmergencyEvent,
  EmergencyStatus,
  EmergencyTriggerType,
  EvidenceTimelineItem,
  IncidentCategory,
  IncidentReport,
  Journey,
  JourneyStatus,
  LocationMode,
  RelayActivityUpdate,
  RelayContactResponse,
  RelayTimelineEntry,
  RescueRelay,
  SafetyCheckIn,
  SafetyRehearsal,
  SharedJourney,
  TravelMode,
  TrustedContact,
  UserProfile,
} from '../types/sentra';

const LOCAL_STORAGE_KEY = 'sentra_demo_workspace_v1';

export interface WorkspaceState {
  profile: UserProfile | null;
  contacts: TrustedContact[];
  journeys: Journey[];
  emergencies: EmergencyEvent[];
  incidents: IncidentReport[];
  checkins: SafetyCheckIn[];
  sharedJourneys: SharedJourney[];
  rescueRelays: RescueRelay[];
  rehearsals: SafetyRehearsal[];
}

function isoNow(): string {
  return new Date().toISOString();
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SNT-';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function generateIncidentCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `REL-${num}`;
}

function toIsoString(val: unknown): string {
  if (!val) return isoNow();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return isoNow();
}

export function loadLocalWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
      return {
        profile: parsed.profile ?? DEMO_PROFILE,
        contacts: parsed.contacts ?? DEMO_CONTACTS,
        journeys: parsed.journeys ?? DEMO_JOURNEYS,
        emergencies: parsed.emergencies ?? DEMO_EMERGENCIES,
        incidents: parsed.incidents ?? DEMO_INCIDENTS,
        checkins: parsed.checkins ?? DEMO_CHECKINS,
        sharedJourneys: parsed.sharedJourneys ?? DEMO_SHARED_JOURNEYS,
        rescueRelays: parsed.rescueRelays ?? DEMO_RESCUE_RELAYS,
        rehearsals: parsed.rehearsals ?? DEMO_REHEARSALS,
      };
    }
  } catch {
    // Fallback to clean seed
  }
  const initial: WorkspaceState = {
    profile: DEMO_PROFILE,
    contacts: DEMO_CONTACTS,
    journeys: DEMO_JOURNEYS,
    emergencies: DEMO_EMERGENCIES,
    incidents: DEMO_INCIDENTS,
    checkins: DEMO_CHECKINS,
    sharedJourneys: DEMO_SHARED_JOURNEYS,
    rescueRelays: DEMO_RESCUE_RELAYS,
    rehearsals: DEMO_REHEARSALS,
  };
  saveLocalWorkspace(initial);
  return initial;
}

export function saveLocalWorkspace(state: WorkspaceState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in private browsing
  }
}

export function resetLocalWorkspace(customProfile?: Partial<UserProfile>): WorkspaceState {
  const fresh: WorkspaceState = {
    profile: customProfile
      ? {
          ...DEMO_PROFILE,
          ...customProfile,
          uid: DEMO_USER_ID,
          updatedAt: isoNow(),
        }
      : DEMO_PROFILE,
    contacts: DEMO_CONTACTS,
    journeys: DEMO_JOURNEYS,
    emergencies: DEMO_EMERGENCIES,
    incidents: DEMO_INCIDENTS,
    checkins: DEMO_CHECKINS,
    sharedJourneys: DEMO_SHARED_JOURNEYS,
    rescueRelays: DEMO_RESCUE_RELAYS,
    rehearsals: DEMO_REHEARSALS,
  };
  saveLocalWorkspace(fresh);
  return fresh;
}

// ============================================================
// FIRESTORE REAL-TIME SUBSCRIPTIONS
// ============================================================

export function subscribeToUserWorkspace(
  userId: string,
  userEmail: string | null,
  callbacks: {
    onProfile: (profile: UserProfile | null) => void;
    onContacts: (contacts: TrustedContact[]) => void;
    onJourneys: (journeys: Journey[]) => void;
    onEmergencies: (emergencies: EmergencyEvent[]) => void;
    onIncidents: (incidents: IncidentReport[]) => void;
    onCheckins: (checkins: SafetyCheckIn[]) => void;
    onSharedJourneys: (shared: SharedJourney[]) => void;
    onRescueRelays: (relays: RescueRelay[]) => void;
    onRehearsals: (rehearsals: SafetyRehearsal[]) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  const profilePath = `users/${userId}`;
  unsubs.push(
    onSnapshot(
      doc(db, 'users', userId),
      (snap) => {
        if (!snap.exists()) {
          callbacks.onProfile(null);
          return;
        }
        const d = snap.data();
        callbacks.onProfile({
          uid: d.uid,
          fullName: d.fullName,
          email: d.email,
          phone: d.phone,
          preferredCommMethod: d.preferredCommMethod,
          homeLabel: d.homeLabel,
          workLabel: d.workLabel,
          locationSharingEnabled: Boolean(d.locationSharingEnabled),
          discreetModeEnabled: Boolean(d.discreetModeEnabled),
          autoCheckInIntervalMins: Number(d.autoCheckInIntervalMins || 15),
          onboardingComplete: Boolean(d.onboardingComplete),
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt),
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, profilePath)
    )
  );

  const contactsPath = `users/${userId}/contacts`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', userId, 'contacts'),
        where('ownerId', '==', userId),
        orderBy('createdAt', 'desc')
      ),
      (snap) => {
        callbacks.onContacts(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              ownerId: d.ownerId,
              name: d.name,
              relationship: d.relationship,
              phone: d.phone,
              email: d.email,
              notifyOnSos: Boolean(d.notifyOnSos),
              notifyOnJourney: Boolean(d.notifyOnJourney),
              notifyOnMissedCheckIn: Boolean(d.notifyOnMissedCheckIn),
              createdAt: toIsoString(d.createdAt),
              updatedAt: toIsoString(d.updatedAt),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, contactsPath)
    )
  );

  const journeysPath = `users/${userId}/journeys`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', userId, 'journeys'),
        where('ownerId', '==', userId),
        orderBy('createdAt', 'desc')
      ),
      (snap) => {
        callbacks.onJourneys(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              ownerId: d.ownerId,
              destination: d.destination,
              originLabel: d.originLabel,
              travelMode: d.travelMode,
              expectedArrivalAt: d.expectedArrivalAt,
              status: d.status,
              isSimulated: Boolean(d.isSimulated),
              shareCode: d.shareCode,
              sharedWithContactIds: d.sharedWithContactIds || [],
              checkInIntervalMins: Number(d.checkInIntervalMins || 15),
              lastCheckInLabel: d.lastCheckInLabel,
              detectedEventType: d.detectedEventType || 'none',
              detectedEventMessage: d.detectedEventMessage,
              routeSummary: d.routeSummary,
              createdAt: toIsoString(d.createdAt),
              updatedAt: toIsoString(d.updatedAt),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, journeysPath)
    )
  );

  const emergenciesPath = `users/${userId}/emergencies`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', userId, 'emergencies'),
        where('ownerId', '==', userId),
        orderBy('createdAt', 'desc')
      ),
      (snap) => {
        callbacks.onEmergencies(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              ownerId: d.ownerId,
              incidentCode: d.incidentCode,
              triggerType: d.triggerType,
              status: d.status,
              isDiscreet: Boolean(d.isDiscreet),
              locationLabel: d.locationLabel,
              locationAccuracyMeters: d.locationAccuracyMeters,
              locationCapturedAt: d.locationCapturedAt,
              locationMode: d.locationMode,
              journeyId: d.journeyId,
              journeyDestination: d.journeyDestination,
              journeyMode: d.journeyMode,
              notifiedCount: Number(d.notifiedCount || 0),
              selectedContactIds: d.selectedContactIds || [],
              contactResponses: d.contactResponses || [],
              timeline: d.timeline || [],
              relayUpdates: d.relayUpdates || [],
              primaryResponderName: d.primaryResponderName,
              relayShareCode: d.relayShareCode,
              notes: d.notes,
              createdAt: toIsoString(d.createdAt),
              updatedAt: toIsoString(d.updatedAt),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, emergenciesPath)
    )
  );

  const incidentsPath = `users/${userId}/incidents`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', userId, 'incidents'),
        where('ownerId', '==', userId),
        orderBy('createdAt', 'desc')
      ),
      (snap) => {
        callbacks.onIncidents(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              ownerId: d.ownerId,
              title: d.title,
              category: d.category,
              description: d.description,
              occurredAt: d.occurredAt,
              locationLabel: d.locationLabel,
              peopleInvolved: d.peopleInvolved,
              severity: d.severity,
              notes: d.notes,
              attachmentNames: d.attachmentNames || [],
              evidenceItems: d.evidenceItems || [],
              aiSummary: d.aiSummary,
              status: d.status,
              createdAt: toIsoString(d.createdAt),
              updatedAt: toIsoString(d.updatedAt),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, incidentsPath)
    )
  );

  const checkinsPath = `users/${userId}/checkins`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', userId, 'checkins'),
        where('ownerId', '==', userId),
        orderBy('createdAt', 'desc')
      ),
      (snap) => {
        callbacks.onCheckins(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              ownerId: d.ownerId,
              category: d.category,
              summary: d.summary,
              createdAt: toIsoString(d.createdAt),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, checkinsPath)
    )
  );

  const rehearsalsPath = `users/${userId}/rehearsals`;
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', userId, 'rehearsals'),
        where('ownerId', '==', userId),
        orderBy('createdAt', 'desc')
      ),
      (snap) => {
        callbacks.onRehearsals(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              ownerId: d.ownerId,
              scenarioId: d.scenarioId,
              scenarioTitle: d.scenarioTitle,
              topic: d.topic,
              selectedActions: d.selectedActions || [],
              aiFeedbackNotes: d.aiFeedbackNotes || [],
              preparednessScore: Number(d.preparednessScore || 0),
              lessonsLearned: d.lessonsLearned || [],
              completedAt: d.completedAt || toIsoString(d.createdAt),
              createdAt: toIsoString(d.createdAt),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, rehearsalsPath)
    )
  );

  if (userEmail) {
    const sharedPath = 'sharedJourneys';
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'sharedJourneys'),
          where('allowedContactEmails', 'array-contains', userEmail)
        ),
        (snap) => {
          callbacks.onSharedJourneys(
            snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                shareCode: d.shareCode,
                ownerId: d.ownerId,
                ownerName: d.ownerName,
                destination: d.destination,
                travelMode: d.travelMode,
                status: d.status,
                emergencyActive: Boolean(d.emergencyActive),
                lastLocationLabel: d.lastLocationLabel,
                lastCheckInLabel: d.lastCheckInLabel,
                expectedArrivalAt: d.expectedArrivalAt,
                isSimulated: Boolean(d.isSimulated),
                allowedContactEmails: d.allowedContactEmails || [],
                updatedAt: toIsoString(d.updatedAt),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, sharedPath)
      )
    );

    const relaysPath = 'rescueRelays';
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'rescueRelays'),
          where('allowedContactEmails', 'array-contains', userEmail)
        ),
        (snap) => {
          callbacks.onRescueRelays(
            snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                relayId: d.relayId,
                incidentCode: d.incidentCode,
                emergencyId: d.emergencyId,
                ownerId: d.ownerId,
                ownerName: d.ownerName,
                triggerType: d.triggerType,
                status: d.status,
                locationLabel: d.locationLabel,
                locationAccuracyMeters: d.locationAccuracyMeters,
                locationCapturedAt: d.locationCapturedAt,
                locationMode: d.locationMode,
                journeySummary: d.journeySummary,
                allowedContactEmails: d.allowedContactEmails || [],
                contactResponses: d.contactResponses || [],
                timeline: d.timeline || [],
                relayUpdates: d.relayUpdates || [],
                primaryResponderName: d.primaryResponderName,
                createdAt: toIsoString(d.createdAt),
                updatedAt: toIsoString(d.updatedAt),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, relaysPath)
      )
    );
  } else {
    callbacks.onSharedJourneys([]);
    callbacks.onRescueRelays([]);
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

// ============================================================
// FIRESTORE MUTATIONS (SCHEMA-VALIDATED)
// ============================================================

export async function upsertUserProfileFS(
  userId: string,
  profile: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `users/${userId}`;
  const ref = doc(db, 'users', userId);
  try {
    const payload: Record<string, unknown> = {
      fullName: profile.fullName.trim().slice(0, 120),
      email: profile.email.trim().slice(0, 200),
      preferredCommMethod: profile.preferredCommMethod,
      locationSharingEnabled: Boolean(profile.locationSharingEnabled),
      discreetModeEnabled: Boolean(profile.discreetModeEnabled),
      autoCheckInIntervalMins: Math.min(240, Math.max(1, Number(profile.autoCheckInIntervalMins || 15))),
      onboardingComplete: Boolean(profile.onboardingComplete),
      updatedAt: serverTimestamp(),
    };
    if (profile.phone?.trim()) payload.phone = profile.phone.trim().slice(0, 40);
    if (profile.homeLabel?.trim()) payload.homeLabel = profile.homeLabel.trim().slice(0, 160);
    if (profile.workLabel?.trim()) payload.workLabel = profile.workLabel.trim().slice(0, 160);

    if (isNew) {
      await setDoc(ref, {
        ...payload,
        uid: userId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveContactFS(
  userId: string,
  contact: Omit<TrustedContact, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const contactId = existingId || generateSafeId('cnt');
  const path = `users/${userId}/contacts/${contactId}`;
  const ref = doc(db, 'users', userId, 'contacts', contactId);
  try {
    const base: Record<string, unknown> = {
      name: contact.name.trim().slice(0, 120),
      relationship: contact.relationship.trim().slice(0, 80),
      phone: contact.phone.trim().slice(0, 40),
      notifyOnSos: Boolean(contact.notifyOnSos),
      notifyOnJourney: Boolean(contact.notifyOnJourney),
      notifyOnMissedCheckIn: Boolean(contact.notifyOnMissedCheckIn),
      updatedAt: serverTimestamp(),
    };
    if (contact.email?.trim()) {
      base.email = contact.email.trim().slice(0, 200);
    }

    if (!existingId) {
      await setDoc(ref, {
        ...base,
        id: contactId,
        ownerId: userId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, base);
    }
    return contactId;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteContactFS(userId: string, contactId: string): Promise<void> {
  const path = `users/${userId}/contacts/${contactId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'contacts', contactId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createJourneyFS(
  userId: string,
  ownerName: string,
  input: {
    destination: string;
    originLabel?: string;
    travelMode: TravelMode;
    expectedArrivalAt: string;
    isSimulated: boolean;
    sharedWithContactIds: string[];
    allowedContactEmails: string[];
    checkInIntervalMins: number;
    routeSummary?: string;
  }
): Promise<{ journeyId: string; shareCode: string }> {
  const journeyId = generateSafeId('jrn');
  const shareCode = generateShareCode();
  const journeyPath = `users/${userId}/journeys/${journeyId}`;
  const sharedPath = `sharedJourneys/${shareCode}`;

  try {
    const journeyPayload: Record<string, unknown> = {
      id: journeyId,
      ownerId: userId,
      destination: input.destination.trim().slice(0, 240),
      travelMode: input.travelMode,
      expectedArrivalAt: input.expectedArrivalAt.slice(0, 64),
      status: 'active',
      isSimulated: Boolean(input.isSimulated),
      shareCode,
      sharedWithContactIds: input.sharedWithContactIds.slice(0, 20),
      checkInIntervalMins: Math.min(240, Math.max(1, input.checkInIntervalMins)),
      lastCheckInLabel: `Started at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      detectedEventType: 'none',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.originLabel?.trim()) {
      journeyPayload.originLabel = input.originLabel.trim().slice(0, 240);
    }
    if (input.routeSummary?.trim()) {
      journeyPayload.routeSummary = input.routeSummary.trim().slice(0, 240);
    }

    await setDoc(doc(db, 'users', userId, 'journeys', journeyId), journeyPayload);

    if (input.allowedContactEmails.length > 0) {
      await setDoc(doc(db, 'sharedJourneys', shareCode), {
        shareCode,
        ownerId: userId,
        ownerName: ownerName.slice(0, 120),
        destination: input.destination.trim().slice(0, 240),
        travelMode: input.travelMode,
        status: 'active',
        emergencyActive: false,
        lastLocationLabel: (input.originLabel || 'Starting point').slice(0, 240),
        lastCheckInLabel: 'Journey started',
        expectedArrivalAt: input.expectedArrivalAt.slice(0, 64),
        isSimulated: Boolean(input.isSimulated),
        allowedContactEmails: input.allowedContactEmails.slice(0, 20),
        updatedAt: serverTimestamp(),
      });
    }

    await logCheckInFS(
      userId,
      'journey_started',
      `Started ${input.isSimulated ? 'demonstration ' : ''}journey to ${input.destination.slice(0, 120)}`
    );

    return { journeyId, shareCode };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${journeyPath} / ${sharedPath}`);
  }
}

export async function updateJourneyFS(
  userId: string,
  journey: Journey,
  updates: {
    status?: JourneyStatus;
    lastCheckInLabel?: string;
    detectedEventType?: DetectedJourneyEvent;
    detectedEventMessage?: string;
  }
): Promise<void> {
  const path = `users/${userId}/journeys/${journey.id}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.lastCheckInLabel !== undefined)
      payload.lastCheckInLabel = updates.lastCheckInLabel.slice(0, 120);
    if (updates.detectedEventType !== undefined)
      payload.detectedEventType = updates.detectedEventType;
    if (updates.detectedEventMessage !== undefined)
      payload.detectedEventMessage = updates.detectedEventMessage.slice(0, 400);

    await updateDoc(doc(db, 'users', userId, 'journeys', journey.id), payload);

    if (journey.shareCode) {
      try {
        const sharedSnap = await getDoc(doc(db, 'sharedJourneys', journey.shareCode));
        if (sharedSnap.exists()) {
          await updateDoc(doc(db, 'sharedJourneys', journey.shareCode), {
            status: updates.status ?? journey.status,
            emergencyActive: (updates.status ?? journey.status) === 'escalated',
            lastCheckInLabel: (updates.lastCheckInLabel ?? journey.lastCheckInLabel ?? '').slice(0, 120),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Shared doc optional
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function sanitizeRelayContactResponses(items: RelayContactResponse[]): RelayContactResponse[] {
  return items.slice(0, 20).map((c) => {
    const clean: RelayContactResponse = {
      contactId: String(c.contactId).slice(0, 128),
      contactName: String(c.contactName).slice(0, 120),
      relationship: String(c.relationship).slice(0, 80),
      deliveryStatus: c.deliveryStatus,
      responseStatus: c.responseStatus,
      updatedAt: String(c.updatedAt).slice(0, 64),
    };
    if (c.contactEmail?.trim()) clean.contactEmail = c.contactEmail.trim().slice(0, 200);
    if (c.note?.trim()) clean.note = c.note.trim().slice(0, 300);
    return clean;
  });
}

function sanitizeRelayTimeline(items: RelayTimelineEntry[]): RelayTimelineEntry[] {
  return items.slice(0, 40).map((t) => ({
    id: String(t.id).slice(0, 128),
    eventType: t.eventType,
    label: String(t.label).slice(0, 240),
    actor: String(t.actor).slice(0, 120),
    timestamp: String(t.timestamp).slice(0, 64),
  }));
}

function sanitizeRelayUpdates(items: RelayActivityUpdate[]): RelayActivityUpdate[] {
  return items.slice(0, 30).map((u) => ({
    id: String(u.id).slice(0, 128),
    authorName: String(u.authorName).slice(0, 120),
    message: String(u.message).slice(0, 400),
    createdAt: String(u.createdAt).slice(0, 64),
  }));
}

export async function createEmergencyFS(
  userId: string,
  ownerName: string,
  input: {
    incidentCode: string;
    triggerType: EmergencyTriggerType;
    status: EmergencyStatus;
    isDiscreet: boolean;
    locationLabel: string;
    locationAccuracyMeters?: number;
    locationCapturedAt?: string;
    locationMode?: LocationMode;
    journeyId?: string;
    journeyDestination?: string;
    journeyMode?: string;
    notifiedCount: number;
    selectedContactIds?: string[];
    allowedContactEmails?: string[];
    contactResponses?: RelayContactResponse[];
    timeline?: RelayTimelineEntry[];
    notes?: string;
  }
): Promise<{ emergencyId: string; relayId?: string }> {
  const emergencyId = generateSafeId('emg');
  const relayId =
    input.allowedContactEmails && input.allowedContactEmails.length > 0
      ? generateSafeId('rel')
      : undefined;
  const path = `users/${userId}/emergencies/${emergencyId}`;

  try {
    const payload: Record<string, unknown> = {
      id: emergencyId,
      ownerId: userId,
      incidentCode: input.incidentCode.slice(0, 32),
      triggerType: input.triggerType,
      status: input.status,
      isDiscreet: Boolean(input.isDiscreet),
      locationLabel: input.locationLabel.slice(0, 240),
      notifiedCount: Math.min(100, Math.max(0, input.notifiedCount)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof input.locationAccuracyMeters === 'number') {
      payload.locationAccuracyMeters = Math.min(100000, Math.max(0, input.locationAccuracyMeters));
    }
    if (input.locationCapturedAt) payload.locationCapturedAt = input.locationCapturedAt.slice(0, 64);
    if (input.locationMode) payload.locationMode = input.locationMode;
    if (input.journeyId) payload.journeyId = input.journeyId.slice(0, 128);
    if (input.journeyDestination) payload.journeyDestination = input.journeyDestination.slice(0, 240);
    if (input.journeyMode) payload.journeyMode = input.journeyMode.slice(0, 32);
    if (input.selectedContactIds) payload.selectedContactIds = input.selectedContactIds.slice(0, 20);
    if (input.contactResponses) {
      payload.contactResponses = sanitizeRelayContactResponses(input.contactResponses);
    }
    if (input.timeline) payload.timeline = sanitizeRelayTimeline(input.timeline);
    if (relayId) payload.relayShareCode = relayId;
    if (input.notes?.trim()) payload.notes = input.notes.trim().slice(0, 1000);

    await setDoc(doc(db, 'users', userId, 'emergencies', emergencyId), payload);

    if (relayId && input.allowedContactEmails && input.allowedContactEmails.length > 0) {
      const relayPayload: Record<string, unknown> = {
        relayId,
        incidentCode: input.incidentCode.slice(0, 32),
        emergencyId,
        ownerId: userId,
        ownerName: ownerName.slice(0, 120),
        triggerType: input.triggerType,
        status: input.status,
        locationLabel: input.locationLabel.slice(0, 240),
        allowedContactEmails: input.allowedContactEmails.slice(0, 20),
        contactResponses: sanitizeRelayContactResponses(input.contactResponses || []),
        timeline: sanitizeRelayTimeline(input.timeline || []),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof input.locationAccuracyMeters === 'number') {
        relayPayload.locationAccuracyMeters = Math.min(100000, Math.max(0, input.locationAccuracyMeters));
      }
      if (input.locationCapturedAt) relayPayload.locationCapturedAt = input.locationCapturedAt.slice(0, 64);
      if (input.locationMode) relayPayload.locationMode = input.locationMode;
      if (input.journeyDestination) {
        relayPayload.journeySummary = `${input.journeyMode || 'Trip'} -> ${input.journeyDestination}`.slice(0, 240);
      }

      await setDoc(doc(db, 'rescueRelays', relayId), relayPayload);
    }

    return { emergencyId, relayId };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateEmergencyFS(
  userId: string,
  emergencyId: string,
  updates: {
    status: EmergencyStatus;
    locationLabel?: string;
    locationAccuracyMeters?: number;
    locationCapturedAt?: string;
    locationMode?: LocationMode;
    notifiedCount?: number;
    selectedContactIds?: string[];
    contactResponses?: RelayContactResponse[];
    timeline?: RelayTimelineEntry[];
    relayUpdates?: RelayActivityUpdate[];
    primaryResponderName?: string;
    notes?: string;
    relayShareCode?: string;
  }
): Promise<void> {
  const path = `users/${userId}/emergencies/${emergencyId}`;
  try {
    const payload: Record<string, unknown> = {
      status: updates.status,
      updatedAt: serverTimestamp(),
    };
    if (updates.locationLabel !== undefined)
      payload.locationLabel = updates.locationLabel.slice(0, 240);
    if (typeof updates.locationAccuracyMeters === 'number')
      payload.locationAccuracyMeters = Math.min(100000, Math.max(0, updates.locationAccuracyMeters));
    if (updates.locationCapturedAt !== undefined)
      payload.locationCapturedAt = updates.locationCapturedAt.slice(0, 64);
    if (updates.locationMode !== undefined) payload.locationMode = updates.locationMode;
    if (updates.notifiedCount !== undefined)
      payload.notifiedCount = Math.min(100, Math.max(0, updates.notifiedCount));
    if (updates.selectedContactIds !== undefined)
      payload.selectedContactIds = updates.selectedContactIds.slice(0, 20);
    if (updates.contactResponses !== undefined)
      payload.contactResponses = sanitizeRelayContactResponses(updates.contactResponses);
    if (updates.timeline !== undefined)
      payload.timeline = sanitizeRelayTimeline(updates.timeline);
    if (updates.relayUpdates !== undefined)
      payload.relayUpdates = sanitizeRelayUpdates(updates.relayUpdates);
    if (updates.primaryResponderName !== undefined)
      payload.primaryResponderName = updates.primaryResponderName.slice(0, 120);
    if (updates.notes !== undefined) payload.notes = updates.notes.slice(0, 1000);

    await updateDoc(doc(db, 'users', userId, 'emergencies', emergencyId), payload);

    if (updates.relayShareCode) {
      try {
        const relayRef = doc(db, 'rescueRelays', updates.relayShareCode);
        const snap = await getDoc(relayRef);
        if (snap.exists()) {
          const relayUpdatePayload: Record<string, unknown> = {
            status: updates.status,
            updatedAt: serverTimestamp(),
          };
          if (updates.locationLabel !== undefined)
            relayUpdatePayload.locationLabel = updates.locationLabel.slice(0, 240);
          if (typeof updates.locationAccuracyMeters === 'number')
            relayUpdatePayload.locationAccuracyMeters = Math.min(100000, Math.max(0, updates.locationAccuracyMeters));
          if (updates.locationCapturedAt !== undefined)
            relayUpdatePayload.locationCapturedAt = updates.locationCapturedAt.slice(0, 64);
          if (updates.locationMode !== undefined)
            relayUpdatePayload.locationMode = updates.locationMode;
          if (updates.contactResponses !== undefined)
            relayUpdatePayload.contactResponses = sanitizeRelayContactResponses(updates.contactResponses);
          if (updates.timeline !== undefined)
            relayUpdatePayload.timeline = sanitizeRelayTimeline(updates.timeline);
          if (updates.relayUpdates !== undefined)
            relayUpdatePayload.relayUpdates = sanitizeRelayUpdates(updates.relayUpdates);
          if (updates.primaryResponderName !== undefined)
            relayUpdatePayload.primaryResponderName = updates.primaryResponderName.slice(0, 120);

          await updateDoc(relayRef, relayUpdatePayload);
        }
      } catch {
        // Relay sync optional if already terminal or absent
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function respondToRescueRelayFS(
  relayId: string,
  updates: {
    contactResponses: RelayContactResponse[];
    timeline: RelayTimelineEntry[];
    relayUpdates?: RelayActivityUpdate[];
    primaryResponderName?: string;
  }
): Promise<void> {
  const path = `rescueRelays/${relayId}`;
  try {
    const payload: Record<string, unknown> = {
      contactResponses: sanitizeRelayContactResponses(updates.contactResponses),
      timeline: sanitizeRelayTimeline(updates.timeline),
      updatedAt: serverTimestamp(),
    };
    if (updates.relayUpdates !== undefined) {
      payload.relayUpdates = sanitizeRelayUpdates(updates.relayUpdates);
    }
    if (updates.primaryResponderName !== undefined) {
      payload.primaryResponderName = updates.primaryResponderName.slice(0, 120);
    }
    await updateDoc(doc(db, 'rescueRelays', relayId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function sanitizeEvidenceItems(items: EvidenceTimelineItem[]): EvidenceTimelineItem[] {
  return items.slice(0, 20).map((item) => {
    const clean: EvidenceTimelineItem = {
      id: String(item.id).slice(0, 128),
      kind: item.kind,
      label: String(item.label).slice(0, 180),
      capturedAt: String(item.capturedAt).slice(0, 64),
    };
    if (item.note?.trim()) clean.note = item.note.trim().slice(0, 400);
    return clean;
  });
}

function sanitizeAiSummary(summary: AftercareStructuredSummary): AftercareStructuredSummary {
  return {
    chronologicalSummary: String(summary.chronologicalSummary || '').slice(0, 2000),
    sequenceOfEvents: (summary.sequenceOfEvents || []).slice(0, 15).map((s) => String(s).slice(0, 300)),
    reportedFacts: (summary.reportedFacts || []).slice(0, 15).map((s) => String(s).slice(0, 300)),
    assumptionsToSeparate: (summary.assumptionsToSeparate || []).slice(0, 10).map((s) => String(s).slice(0, 300)),
    missingInformation: (summary.missingInformation || []).slice(0, 15).map((s) => String(s).slice(0, 300)),
    source: summary.source === 'gemini_live' ? 'gemini_live' : 'demo_organizer',
    generatedAt: String(summary.generatedAt || isoNow()).slice(0, 64),
  };
}

export async function createIncidentFS(
  userId: string,
  input: Omit<IncidentReport, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'localAttachments'>
): Promise<string> {
  const incidentId = generateSafeId('inc');
  const path = `users/${userId}/incidents/${incidentId}`;
  try {
    const payload: Record<string, unknown> = {
      id: incidentId,
      ownerId: userId,
      title: input.title.trim().slice(0, 180),
      description: input.description.trim().slice(0, 4000),
      occurredAt: input.occurredAt.slice(0, 64),
      severity: input.severity,
      status: input.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.category) payload.category = input.category;
    if (input.locationLabel?.trim())
      payload.locationLabel = input.locationLabel.trim().slice(0, 240);
    if (input.peopleInvolved?.trim())
      payload.peopleInvolved = input.peopleInvolved.trim().slice(0, 400);
    if (input.notes?.trim()) payload.notes = input.notes.trim().slice(0, 2000);
    if (input.attachmentNames && input.attachmentNames.length > 0) {
      payload.attachmentNames = input.attachmentNames.slice(0, 10);
    }
    if (input.evidenceItems && input.evidenceItems.length > 0) {
      payload.evidenceItems = sanitizeEvidenceItems(input.evidenceItems);
    }
    if (input.aiSummary) {
      payload.aiSummary = sanitizeAiSummary(input.aiSummary);
    }

    await setDoc(doc(db, 'users', userId, 'incidents', incidentId), payload);
    await logCheckInFS(
      userId,
      'incident_logged',
      `${input.status === 'draft' ? 'Saved Aftercare draft' : 'Documented incident'}: ${input.title.slice(0, 120)}`
    );
    return incidentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateIncidentFS(
  userId: string,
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
): Promise<void> {
  const path = `users/${userId}/incidents/${incidentId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.title !== undefined) payload.title = updates.title.trim().slice(0, 180);
    if (updates.category !== undefined) payload.category = updates.category;
    if (updates.description !== undefined)
      payload.description = updates.description.trim().slice(0, 4000);
    if (updates.occurredAt !== undefined)
      payload.occurredAt = updates.occurredAt.slice(0, 64);
    if (updates.locationLabel !== undefined)
      payload.locationLabel = updates.locationLabel.trim().slice(0, 240);
    if (updates.peopleInvolved !== undefined)
      payload.peopleInvolved = updates.peopleInvolved.trim().slice(0, 400);
    if (updates.severity !== undefined) payload.severity = updates.severity;
    if (updates.notes !== undefined) payload.notes = updates.notes.trim().slice(0, 2000);
    if (updates.attachmentNames !== undefined)
      payload.attachmentNames = updates.attachmentNames.slice(0, 10);
    if (updates.evidenceItems !== undefined)
      payload.evidenceItems = sanitizeEvidenceItems(updates.evidenceItems);
    if (updates.aiSummary !== undefined)
      payload.aiSummary = sanitizeAiSummary(updates.aiSummary);
    if (updates.status !== undefined) payload.status = updates.status;

    await updateDoc(doc(db, 'users', userId, 'incidents', incidentId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateIncidentStatusFS(
  userId: string,
  incidentId: string,
  status: 'draft' | 'open' | 'resolved'
): Promise<void> {
  await updateIncidentFS(userId, incidentId, { status });
}

export async function deleteIncidentFS(userId: string, incidentId: string): Promise<void> {
  const path = `users/${userId}/incidents/${incidentId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'incidents', incidentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createRehearsalFS(
  userId: string,
  input: Omit<SafetyRehearsal, 'id' | 'ownerId' | 'createdAt'>
): Promise<string> {
  const rehearsalId = generateSafeId('reh');
  const path = `users/${userId}/rehearsals/${rehearsalId}`;
  try {
    const payload: Record<string, unknown> = {
      id: rehearsalId,
      ownerId: userId,
      scenarioId: input.scenarioId.slice(0, 64),
      scenarioTitle: input.scenarioTitle.slice(0, 160),
      topic: input.topic.slice(0, 120),
      selectedActions: (input.selectedActions || []).slice(0, 10).map((a) => String(a).slice(0, 200)),
      preparednessScore: Math.min(100, Math.max(0, Math.round(input.preparednessScore))),
      completedAt: input.completedAt.slice(0, 64),
      createdAt: serverTimestamp(),
    };
    if (input.aiFeedbackNotes && input.aiFeedbackNotes.length > 0) {
      payload.aiFeedbackNotes = input.aiFeedbackNotes.slice(0, 10).map((n) => String(n).slice(0, 400));
    }
    if (input.lessonsLearned && input.lessonsLearned.length > 0) {
      payload.lessonsLearned = input.lessonsLearned.slice(0, 10).map((l) => String(l).slice(0, 240));
    }

    await setDoc(doc(db, 'users', userId, 'rehearsals', rehearsalId), payload);
    await logCheckInFS(
      userId,
      'rehearsal_completed',
      `Completed rehearsal: ${input.scenarioTitle.slice(0, 120)}`
    );
    return rehearsalId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function logCheckInFS(
  userId: string,
  category: CheckInCategory,
  summary: string
): Promise<void> {
  const checkinId = generateSafeId('chk');
  const path = `users/${userId}/checkins/${checkinId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'checkins', checkinId), {
      id: checkinId,
      ownerId: userId,
      category,
      summary: summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function lookupSharedJourneyFS(shareCode: string): Promise<SharedJourney | null> {
  const cleaned = shareCode.trim().toUpperCase();
  if (!cleaned || !/^[a-zA-Z0-9_-]+$/.test(cleaned)) return null;
  const path = `sharedJourneys/${cleaned}`;
  try {
    const snap = await getDoc(doc(db, 'sharedJourneys', cleaned));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      shareCode: d.shareCode,
      ownerId: d.ownerId,
      ownerName: d.ownerName,
      destination: d.destination,
      travelMode: d.travelMode,
      status: d.status,
      emergencyActive: Boolean(d.emergencyActive),
      lastLocationLabel: d.lastLocationLabel,
      lastCheckInLabel: d.lastCheckInLabel,
      expectedArrivalAt: d.expectedArrivalAt,
      isSimulated: Boolean(d.isSimulated),
      allowedContactEmails: d.allowedContactEmails || [],
      updatedAt: toIsoString(d.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function applyContactResponseToRelayState(
  currentResponses: RelayContactResponse[],
  currentTimeline: RelayTimelineEntry[],
  currentPrimary: string | undefined,
  contactId: string,
  nextStatus: ContactResponseStatus,
  note?: string
): {
  contactResponses: RelayContactResponse[];
  timeline: RelayTimelineEntry[];
  primaryResponderName?: string;
} {
  const now = isoNow();
  const target = currentResponses.find((c) => c.contactId === contactId);
  const contactName = target?.contactName || 'Trusted Contact';

  const hadAck = currentTimeline.some((t) => t.eventType === 'first_acknowledgement');
  const hadResp = currentTimeline.some((t) => t.eventType === 'response_initiated');

  const updatedResponses = currentResponses.map((c) =>
    c.contactId === contactId
      ? {
          ...c,
          responseStatus: nextStatus,
          updatedAt: now,
          ...(note !== undefined ? { note } : {}),
        }
      : c
  );

  const nextTimeline = [...currentTimeline];
  let nextPrimary = currentPrimary;

  if (nextStatus === 'acknowledged') {
    if (!hadAck) {
      nextTimeline.push({
        id: generateSafeId('tl'),
        eventType: 'first_acknowledgement',
        label: `${contactName} acknowledged receiving the alert`,
        actor: contactName,
        timestamp: now,
      });
    } else {
      nextTimeline.push({
        id: generateSafeId('tl'),
        eventType: 'contact_update',
        label: `${contactName} acknowledged receipt`,
        actor: contactName,
        timestamp: now,
      });
    }
    if (nextPrimary === contactName) nextPrimary = undefined;
  } else if (nextStatus === 'responding') {
    nextPrimary = contactName;
    nextTimeline.push({
      id: generateSafeId('tl'),
      eventType: !hadResp ? 'response_initiated' : 'contact_update',
      label: `${contactName} marked Responding (taking responsibility for assistance)`,
      actor: contactName,
      timestamp: now,
    });
  } else if (nextStatus === 'unable') {
    if (nextPrimary === contactName) {
      const otherResponder = updatedResponses.find(
        (c) => c.contactId !== contactId && c.responseStatus === 'responding'
      );
      nextPrimary = otherResponder?.contactName;
    }
    nextTimeline.push({
      id: generateSafeId('tl'),
      eventType: 'contact_update',
      label: `${contactName} marked Unable to Respond right now`,
      actor: contactName,
      timestamp: now,
    });
  }

  return {
    contactResponses: updatedResponses,
    timeline: nextTimeline,
    primaryResponderName: nextPrimary,
  };
}
