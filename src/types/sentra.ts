export type PreferredCommMethod =
  | 'silent_sms_app'
  | 'call_location'
  | 'circle_escalation';

export type TravelMode = 'WALKING' | 'CAB' | 'TRANSIT' | 'DRIVING';

export type JourneyStatus =
  | 'active'
  | 'attention_needed'
  | 'escalated'
  | 'arrived_safely'
  | 'cancelled';

export type DetectedJourneyEvent =
  | 'none'
  | 'unexpected_route_change'
  | 'unexpected_stop'
  | 'missed_checkin'
  | 'delayed_arrival';

export type EmergencyTriggerType =
  | 'manual_sos'
  | 'discreet_sos'
  | 'ai_escalation'
  | 'missed_checkin'
  | 'journey_event';

export type EmergencyStatus =
  | 'confirming'
  | 'active'
  | 'contacts_notified'
  | 'resolved'
  | 'cancelled';

export type LocationMode = 'last_known' | 'live_session' | 'unavailable';

export type ContactDeliveryStatus =
  | 'pending'
  | 'simulated_queued'
  | 'shared_in_app'
  | 'notified';

export type ContactResponseStatus =
  | 'pending'
  | 'acknowledged'
  | 'responding'
  | 'unable';

export interface RelayContactResponse {
  contactId: string;
  contactName: string;
  relationship: string;
  contactEmail?: string;
  deliveryStatus: ContactDeliveryStatus;
  responseStatus: ContactResponseStatus;
  updatedAt: string;
  note?: string;
}

export type RelayTimelineEventType =
  | 'activated'
  | 'location_captured'
  | 'contacts_notified'
  | 'first_acknowledgement'
  | 'response_initiated'
  | 'contact_update'
  | 'resolved'
  | 'cancelled';

export interface RelayTimelineEntry {
  id: string;
  eventType: RelayTimelineEventType;
  label: string;
  actor: string;
  timestamp: string;
}

export interface RelayActivityUpdate {
  id: string;
  authorName: string;
  message: string;
  createdAt: string;
}

export type IncidentSeverity = 'low' | 'moderate' | 'high' | 'critical';

export type IncidentCategory =
  | 'harassment'
  | 'stalking'
  | 'unsafe_transit'
  | 'unwanted_attention'
  | 'verbal_threat'
  | 'other';

export type CheckInCategory =
  | 'checkin_safe'
  | 'journey_started'
  | 'journey_arrived'
  | 'emergency_triggered'
  | 'emergency_resolved'
  | 'incident_logged'
  | 'rehearsal_completed';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  preferredCommMethod: PreferredCommMethod;
  homeLabel?: string;
  workLabel?: string;
  locationSharingEnabled: boolean;
  discreetModeEnabled: boolean;
  autoCheckInIntervalMins: number;
  onboardingComplete: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface TrustedContact {
  id: string;
  ownerId: string;
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  notifyOnSos: boolean;
  notifyOnJourney: boolean;
  notifyOnMissedCheckIn: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Journey {
  id: string;
  ownerId: string;
  destination: string;
  originLabel?: string;
  travelMode: TravelMode;
  expectedArrivalAt: string;
  status: JourneyStatus;
  isSimulated: boolean;
  shareCode?: string;
  sharedWithContactIds?: string[];
  checkInIntervalMins: number;
  lastCheckInLabel?: string;
  detectedEventType: DetectedJourneyEvent;
  detectedEventMessage?: string;
  routeSummary?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface EmergencyEvent {
  id: string;
  ownerId: string;
  incidentCode?: string;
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
  contactResponses?: RelayContactResponse[];
  timeline?: RelayTimelineEntry[];
  relayUpdates?: RelayActivityUpdate[];
  primaryResponderName?: string;
  relayShareCode?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RescueRelay {
  relayId: string;
  incidentCode: string;
  emergencyId: string;
  ownerId: string;
  ownerName: string;
  triggerType: EmergencyTriggerType;
  status: EmergencyStatus;
  locationLabel: string;
  locationAccuracyMeters?: number;
  locationCapturedAt?: string;
  locationMode?: LocationMode;
  journeySummary?: string;
  allowedContactEmails: string[];
  contactResponses: RelayContactResponse[];
  timeline: RelayTimelineEntry[];
  relayUpdates?: RelayActivityUpdate[];
  primaryResponderName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface IncidentAttachment {
  name: string;
  type: string;
  sizeLabel: string;
  previewUrl?: string;
}

export interface EvidenceTimelineItem {
  id: string;
  kind: 'photo' | 'document' | 'screenshot' | 'note' | 'voice_note';
  label: string;
  note?: string;
  capturedAt: string;
}

export interface AftercareStructuredSummary {
  chronologicalSummary: string;
  sequenceOfEvents: string[];
  reportedFacts: string[];
  assumptionsToSeparate: string[];
  missingInformation: string[];
  source: 'gemini_live' | 'demo_organizer';
  generatedAt: string;
}

export interface IncidentReport {
  id: string;
  ownerId: string;
  title: string;
  category?: IncidentCategory;
  description: string;
  occurredAt: string;
  locationLabel?: string;
  peopleInvolved?: string;
  severity: IncidentSeverity;
  notes?: string;
  attachmentNames?: string[];
  evidenceItems?: EvidenceTimelineItem[];
  aiSummary?: AftercareStructuredSummary;
  localAttachments?: IncidentAttachment[];
  status: 'draft' | 'open' | 'resolved';
  createdAt?: string;
  updatedAt?: string;
}

export interface SafetyCheckIn {
  id: string;
  ownerId: string;
  category: CheckInCategory;
  summary: string;
  createdAt?: string;
}

export interface SharedJourney {
  shareCode: string;
  ownerId: string;
  ownerName: string;
  destination: string;
  travelMode: TravelMode;
  status: JourneyStatus;
  emergencyActive: boolean;
  lastLocationLabel?: string;
  lastCheckInLabel?: string;
  expectedArrivalAt?: string;
  isSimulated: boolean;
  allowedContactEmails: string[];
  updatedAt?: string;
}

export interface SafetyRehearsal {
  id: string;
  ownerId: string;
  scenarioId: string;
  scenarioTitle: string;
  topic: string;
  selectedActions: string[];
  aiFeedbackNotes?: string[];
  preparednessScore: number;
  lessonsLearned?: string[];
  completedAt: string;
  createdAt?: string;
}

export type AIActionKey =
  | 'share_location'
  | 'activate_sos'
  | 'find_safe_exit'
  | 'start_journey'
  | 'document_incident'
  | 'contact_circle';

export interface AICompanionMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  source?: 'gemini_live' | 'demo_scenario';
  identifiedConcerns?: string[];
  immediateDangerPrompt?: boolean;
  recommendedActions?: AIActionKey[];
  suggestedFollowUps?: string[];
}

export type AppView =
  | 'landing'
  | 'auth'
  | 'onboarding'
  | 'dashboard'
  | 'rescue-relay'
  | 'companion'
  | 'journey'
  | 'safe-exit'
  | 'evidence'
  | 'aftercare'
  | 'safety-rehearsal'
  | 'trusted-circle'
  | 'history'
  | 'settings';
