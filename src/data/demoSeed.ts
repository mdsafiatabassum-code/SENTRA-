import type {
  AIActionKey,
  AftercareStructuredSummary,
  EmergencyEvent,
  IncidentReport,
  Journey,
  RescueRelay,
  SafetyCheckIn,
  SafetyRehearsal,
  SharedJourney,
  TrustedContact,
  UserProfile,
} from '../types/sentra';

export const DEMO_USER_ID = 'demo-elena-rostova';

export const DEMO_PROFILE: UserProfile = {
  uid: DEMO_USER_ID,
  fullName: 'Elena Vance',
  email: 'elena.vance@demo.sentra.app',
  phone: '+1 (415) 555-0194',
  preferredCommMethod: 'silent_sms_app',
  homeLabel: 'Mission District · 18th St',
  workLabel: 'SoMa Medical Center · Howard St',
  locationSharingEnabled: true,
  discreetModeEnabled: false,
  autoCheckInIntervalMins: 15,
  onboardingComplete: true,
  createdAt: '2026-11-20T18:00:00.000Z',
  updatedAt: '2026-11-28T07:30:00.000Z',
};

export const DEMO_CONTACTS: TrustedContact[] = [
  {
    id: 'contact-maya-lin',
    ownerId: DEMO_USER_ID,
    name: 'Maya Lin',
    relationship: 'Sister',
    phone: '+1 (415) 555-0142',
    email: 'maya.lin@demo.sentra.app',
    notifyOnSos: true,
    notifyOnJourney: true,
    notifyOnMissedCheckIn: true,
    createdAt: '2026-11-20T18:05:00.000Z',
    updatedAt: '2026-11-20T18:05:00.000Z',
  },
  {
    id: 'contact-priya-nair',
    ownerId: DEMO_USER_ID,
    name: 'Dr. Priya Nair',
    relationship: 'Colleague · Night Shift Partner',
    phone: '+1 (415) 555-0178',
    email: 'priya.nair@demo.sentra.app',
    notifyOnSos: true,
    notifyOnJourney: true,
    notifyOnMissedCheckIn: false,
    createdAt: '2026-11-21T09:15:00.000Z',
    updatedAt: '2026-11-21T09:15:00.000Z',
  },
  {
    id: 'contact-claire-bennett',
    ownerId: DEMO_USER_ID,
    name: 'Claire Bennett',
    relationship: 'Roommate',
    phone: '+1 (415) 555-0161',
    email: 'claire.bennett@demo.sentra.app',
    notifyOnSos: true,
    notifyOnJourney: false,
    notifyOnMissedCheckIn: true,
    createdAt: '2026-11-22T20:00:00.000Z',
    updatedAt: '2026-11-22T20:00:00.000Z',
  },
];

export const DEMO_JOURNEYS: Journey[] = [
  {
    id: 'journey-demo-1',
    ownerId: DEMO_USER_ID,
    destination: 'Mission District · 18th St',
    originLabel: 'SoMa Medical Center · Howard St',
    travelMode: 'CAB',
    expectedArrivalAt: '2026-11-26T23:45:00.000Z',
    status: 'arrived_safely',
    isSimulated: true,
    shareCode: 'DEMO-842A',
    sharedWithContactIds: ['contact-maya-lin', 'contact-priya-nair'],
    checkInIntervalMins: 10,
    lastCheckInLabel: 'Confirmed safe arrival at 23:42',
    detectedEventType: 'none',
    routeSummary: '4.1 km · Howard St to 18th St (Demo)',
    createdAt: '2026-11-26T23:20:00.000Z',
    updatedAt: '2026-11-26T23:42:00.000Z',
  },
  {
    id: 'journey-demo-2',
    ownerId: DEMO_USER_ID,
    destination: 'Civic Center BART Station',
    originLabel: 'Powell St Corridor',
    travelMode: 'WALKING',
    expectedArrivalAt: '2026-11-24T22:15:00.000Z',
    status: 'arrived_safely',
    isSimulated: true,
    shareCode: 'DEMO-319C',
    sharedWithContactIds: ['contact-maya-lin'],
    checkInIntervalMins: 5,
    lastCheckInLabel: 'Confirmed safe arrival at 22:14',
    detectedEventType: 'none',
    routeSummary: '1.3 km · Market St Corridor (Demo)',
    createdAt: '2026-11-24T21:55:00.000Z',
    updatedAt: '2026-11-24T22:14:00.000Z',
  },
];

export const DEMO_EMERGENCIES: EmergencyEvent[] = [
  {
    id: 'emg-demo-1',
    ownerId: DEMO_USER_ID,
    incidentCode: 'REL-4821',
    triggerType: 'journey_event',
    status: 'resolved',
    isDiscreet: true,
    locationLabel: 'Demo Route · Embarcadero Transit Stop',
    locationAccuracyMeters: 28,
    locationCapturedAt: '2026-11-23T23:50:10.000Z',
    locationMode: 'last_known',
    journeyId: 'journey-demo-1',
    journeyDestination: 'Mission District · 18th St',
    journeyMode: 'CAB',
    notifiedCount: 2,
    selectedContactIds: ['contact-maya-lin', 'contact-priya-nair'],
    primaryResponderName: 'Maya Lin',
    contactResponses: [
      {
        contactId: 'contact-maya-lin',
        contactName: 'Maya Lin',
        relationship: 'Sister',
        contactEmail: 'maya.lin@demo.sentra.app',
        deliveryStatus: 'simulated_queued',
        responseStatus: 'responding',
        updatedAt: '2026-11-23T23:52:00.000Z',
        note: 'On live audio call, tracking drop-off at lit pharmacy.',
      },
      {
        contactId: 'contact-priya-nair',
        contactName: 'Dr. Priya Nair',
        relationship: 'Colleague · Night Shift Partner',
        contactEmail: 'priya.nair@demo.sentra.app',
        deliveryStatus: 'simulated_queued',
        responseStatus: 'acknowledged',
        updatedAt: '2026-11-23T23:53:00.000Z',
        note: 'Monitoring relay updates; standing by if Maya needs backup.',
      },
    ],
    timeline: [
      {
        id: 'tl-demo-1',
        eventType: 'activated',
        label: 'Emergency escalation activated (Discreet Mode)',
        actor: 'Elena Vance',
        timestamp: '2026-11-23T23:50:00.000Z',
      },
      {
        id: 'tl-demo-2',
        eventType: 'location_captured',
        label: 'Last known location captured (±28m accuracy)',
        actor: 'SENTRA System',
        timestamp: '2026-11-23T23:50:10.000Z',
      },
      {
        id: 'tl-demo-3',
        eventType: 'contacts_notified',
        label: 'Simulated demonstration notifications logged for 2 contacts',
        actor: 'Rescue Relay',
        timestamp: '2026-11-23T23:50:30.000Z',
      },
      {
        id: 'tl-demo-4',
        eventType: 'first_acknowledgement',
        label: 'Dr. Priya Nair acknowledged the alert',
        actor: 'Dr. Priya Nair',
        timestamp: '2026-11-23T23:51:40.000Z',
      },
      {
        id: 'tl-demo-5',
        eventType: 'response_initiated',
        label: 'Maya Lin claimed primary response (Responding)',
        actor: 'Maya Lin',
        timestamp: '2026-11-23T23:52:00.000Z',
      },
      {
        id: 'tl-demo-6',
        eventType: 'resolved',
        label: 'Emergency confirmed resolved by user',
        actor: 'Elena Vance',
        timestamp: '2026-11-24T00:04:00.000Z',
      },
    ],
    relayUpdates: [
      {
        id: 'ru-demo-1',
        authorName: 'Maya Lin',
        message: 'Confirmed you reached the 24h pharmacy lobby safely.',
        createdAt: '2026-11-23T23:58:00.000Z',
      },
    ],
    notes: 'Resolved after cab completed unexpected detour due to road closure.',
    createdAt: '2026-11-23T23:50:00.000Z',
    updatedAt: '2026-11-24T00:04:00.000Z',
  },
];

export const DEMO_RESCUE_RELAYS: RescueRelay[] = [];

export const DEMO_INCIDENTS: IncidentReport[] = [
  {
    id: 'inc-demo-1',
    ownerId: DEMO_USER_ID,
    title: 'Late-shift cab route deviation near Market St',
    category: 'unsafe_transit',
    description:
      'Driver turned off the expected route onto a poorly lit side street without explaining. I used SENTRA Companion to evaluate options, shared my journey code with Maya, and requested drop-off at a busy 24-hour pharmacy.',
    occurredAt: '2026-11-23T23:48',
    locationLabel: 'Market St & 8th St (Demo)',
    peopleInvolved: 'Rideshare driver (vehicle plate noted in receipt)',
    severity: 'moderate',
    notes: 'Plate notation and trip receipt saved in personal records.',
    attachmentNames: ['rideshare_receipt_demo.pdf'],
    evidenceItems: [
      {
        id: 'ev-demo-1',
        kind: 'document',
        label: 'rideshare_receipt_demo.pdf',
        note: 'Digital trip receipt showing route timestamp',
        capturedAt: '2026-11-24T00:10:00.000Z',
      },
    ],
    aiSummary: {
      chronologicalSummary:
        'During a late-evening cab commute near Market St & 8th St, the vehicle diverted onto a poorly lit side street without prior explanation. The user consulted SENTRA Companion, shared journey details with a trusted contact, and requested drop-off at an open 24-hour pharmacy.',
      sequenceOfEvents: [
        'Cab departed expected corridor onto an unlit side street near Market St.',
        'User assessed options via SENTRA and shared journey status with Maya.',
        'User exited safely at a lit 24-hour pharmacy and preserved trip receipt.',
      ],
      reportedFacts: [
        'Time logged: 2026-11-23 23:48.',
        'Location noted: Market St & 8th St.',
        'Supporting receipt preserved.',
      ],
      assumptionsToSeparate: [
        'The reason for the driver turning without explanation was not verified.',
      ],
      missingInformation: [
        'Exact street name of the side street if recalled later.',
        'Approximate duration of the detour before exit.',
      ],
      source: 'demo_organizer',
      generatedAt: '2026-11-24T00:18:00.000Z',
    },
    status: 'resolved',
    createdAt: '2026-11-24T00:15:00.000Z',
    updatedAt: '2026-11-24T00:25:00.000Z',
  },
];

export const DEMO_CHECKINS: SafetyCheckIn[] = [
  {
    id: 'chk-demo-1',
    ownerId: DEMO_USER_ID,
    category: 'journey_arrived',
    summary: 'Confirmed safe arrival at Mission District · 18th St (Demo)',
    createdAt: '2026-11-26T23:42:00.000Z',
  },
  {
    id: 'chk-demo-2',
    ownerId: DEMO_USER_ID,
    category: 'checkin_safe',
    summary: 'Routine safety check-in confirmed during walking commute (Demo)',
    createdAt: '2026-11-24T22:05:00.000Z',
  },
  {
    id: 'chk-demo-3',
    ownerId: DEMO_USER_ID,
    category: 'emergency_resolved',
    summary: 'Resolved discreet route-deviation escalation after reaching lit public location (Demo)',
    createdAt: '2026-11-24T00:04:00.000Z',
  },
];

export const DEMO_SHARED_JOURNEYS: SharedJourney[] = [
  {
    shareCode: 'DEMO-842A',
    ownerId: DEMO_USER_ID,
    ownerName: 'Elena Vance (Demo)',
    destination: 'Mission District · 18th St',
    travelMode: 'CAB',
    status: 'arrived_safely',
    emergencyActive: false,
    lastLocationLabel: 'Mission District · 18th St (Demo)',
    lastCheckInLabel: 'Confirmed safe arrival at 23:42',
    expectedArrivalAt: '2026-11-26T23:45:00.000Z',
    isSimulated: true,
    allowedContactEmails: ['maya.lin@demo.sentra.app', 'priya.nair@demo.sentra.app'],
    updatedAt: '2026-11-26T23:42:00.000Z',
  },
];

export const DEMO_REHEARSALS: SafetyRehearsal[] = [
  {
    id: 'reh-demo-1',
    ownerId: DEMO_USER_ID,
    scenarioId: 'unexpected-cab-route',
    scenarioTitle: 'Scenario 1: Unexpected Cab Route',
    topic: 'Transit & Rideshare Verification',
    selectedActions: [
      'Quietly check the route app & share journey status with Trusted Circle',
      'Trigger a discreet Rescue Relay alert & open Safe Exit venues',
      'Stay inside the lit venue, confirm Rescue Relay update, and note trip details in Aftercare',
    ],
    aiFeedbackNotes: [
      'Maintained calm observation and shared journey context early before exiting at a well-lit commercial lobby.',
    ],
    preparednessScore: 95,
    lessonsLearned: [
      'Share journey details before verbal confrontation.',
      'Target open 24-hour lit public entrances rather than unlit corners.',
    ],
    completedAt: '2026-11-25T20:10:00.000Z',
    createdAt: '2026-11-25T20:10:00.000Z',
  },
];

export interface DemoAIScenarioResponse {
  reply: string;
  identifiedConcerns: string[];
  immediateDangerPrompt: boolean;
  recommendedActions: AIActionKey[];
  suggestedFollowUps: string[];
}

export function generateDemoCompanionResponse(userText: string): DemoAIScenarioResponse {
  const lower = userText.toLowerCase();

  if (
    lower.includes('emergency') ||
    lower.includes('sos') ||
    lower.includes('help now') ||
    lower.includes('danger')
  ) {
    return {
      reply:
        'Your safety comes first. If you are in immediate physical danger, please call local emergency services (911 / 112) if you can safely do so. I can also initiate your Smart Emergency Escalation right now to alert your trusted circle discreetly and log your current details.',
      identifiedConcerns: ['Immediate safety request'],
      immediateDangerPrompt: true,
      recommendedActions: ['activate_sos', 'find_safe_exit', 'share_location'],
      suggestedFollowUps: [
        'Start silent emergency alert',
        'Find nearest open safe place',
        'I am safe now, cancel',
      ],
    };
  }

  if (lower.includes('follow') || lower.includes('behind me')) {
    return {
      reply:
        'I hear how unsettling that feels. Let us focus on creating distance and visibility without jumping to conclusions: cross to a well-lit side of the street or step into an open public venue (a pharmacy, cafe, or transit hub) rather than heading straight to a quiet entrance. Are you in immediate danger right now?',
      identifiedConcerns: ['Concern about someone trailing behind', 'Walking alone'],
      immediateDangerPrompt: true,
      recommendedActions: ['find_safe_exit', 'share_location', 'activate_sos'],
      suggestedFollowUps: [
        'Show nearby open safe places',
        'Share my location with circle',
        'I feel in immediate danger',
      ],
    };
  }

  if (
    lower.includes('cab') ||
    lower.includes('driver') ||
    lower.includes('uber') ||
    lower.includes('lyft') ||
    lower.includes('route')
  ) {
    return {
      reply:
        'Thank you for checking in. First, verify whether this detour could be due to traffic or a road closure in your trip app. If the change was not explained or makes you uncomfortable, trust your instincts: share your live journey with a trusted contact now and consider asking to stop at a well-lit public storefront.',
      identifiedConcerns: ['Unexpected route change', 'Rideshare / cab travel'],
      immediateDangerPrompt: true,
      recommendedActions: ['share_location', 'contact_circle', 'activate_sos'],
      suggestedFollowUps: [
        'Share trip with trusted circle',
        'Find a nearby lit safe stop',
        'Escalate emergency discreetly',
      ],
    };
  }

  if (lower.includes('safe place') || lower.includes('shelter') || lower.includes('exit')) {
    return {
      reply:
        'Let us find an open, well-lit public location nearby—such as a 24-hour pharmacy, hospital reception, transit station, or police desk. Open Safe Exit Intelligence below to see nearby verified options and step-by-step directions.',
      identifiedConcerns: ['Seeking nearby safe destination'],
      immediateDangerPrompt: false,
      recommendedActions: ['find_safe_exit', 'share_location', 'start_journey'],
      suggestedFollowUps: [
        'Open Safe Exit Intelligence',
        'Share my location now',
        'Start monitored walk',
      ],
    };
  }

  if (lower.includes('document') || lower.includes('record') || lower.includes('incident')) {
    return {
      reply:
        'Preserving clear, chronological details while they are fresh can be very helpful. You can log what happened, the time, location, and any notes or files inside Evidence Guardian or SENTRA Aftercare. You remain in complete control of what is saved or deleted.',
      identifiedConcerns: ['Incident documentation request'],
      immediateDangerPrompt: false,
      recommendedActions: ['document_incident', 'contact_circle'],
      suggestedFollowUps: [
        'Open Evidence Guardian',
        'I also need to talk to someone',
      ],
    };
  }

  return {
    reply:
      'You do not have to be certain you are in danger for your discomfort to matter. Take a steady breath and stay near lit, populated areas if you are in transit. Would you like to share your location with a trusted contact, find a nearby open public place, or start a monitored check-in?',
    identifiedConcerns: ['Uncomfortable situation', 'Seeking clarity and options'],
    immediateDangerPrompt: true,
    recommendedActions: ['share_location', 'start_journey', 'find_safe_exit'],
    suggestedFollowUps: [
      'Someone may be following me',
      'Share my location with circle',
      'I need a safe place nearby',
    ],
  };
}

export function generateDemoAftercareSummary(input: {
  title: string;
  occurredAt: string;
  locationLabel?: string;
  peopleInvolved?: string;
  rawDescription: string;
}): AftercareStructuredSummary {
  const sentences = input.rawDescription
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const missing: string[] = [];
  if (!input.locationLabel?.trim()) missing.push('Approximate street, stop, or venue name');
  if (!input.peopleInvolved?.trim()) missing.push('Whether bystanders, staff, or witnesses were present');
  if (!/\d{1,2}:\d{2}/.test(input.rawDescription) && !input.occurredAt) {
    missing.push('Approximate time or duration of the event');
  }
  missing.push('Any saved screenshots, receipts, or camera/shop names nearby if remembered');

  return {
    chronologicalSummary: `Based solely on your provided notes (${input.occurredAt || 'time not specified'}${
      input.locationLabel ? ` near ${input.locationLabel}` : ''
    }): ${sentences.slice(0, 3).join(' ')}`.slice(0, 1200),
    sequenceOfEvents:
      sentences.length > 0
        ? sentences.slice(0, 8)
        : ['User-provided incident description logged for personal records.'],
    reportedFacts: [
      input.occurredAt ? `Reported date/time: ${input.occurredAt}` : 'Date/time not yet specified',
      input.locationLabel?.trim()
        ? `Reported location: ${input.locationLabel.trim()}`
        : 'Location left optional by user',
      ...(input.peopleInvolved?.trim()
        ? [`People/descriptions noted by user: ${input.peopleInvolved.trim()}`]
        : []),
    ],
    assumptionsToSeparate: [
      'Demonstration Organiser note: Separate what was directly observed (actions, words, route, time) from perceived intent or unspoken motives.',
    ],
    missingInformation: missing,
    source: 'demo_organizer',
    generatedAt: new Date().toISOString(),
  };
}
