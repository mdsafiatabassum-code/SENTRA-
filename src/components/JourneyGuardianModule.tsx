import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type {
  DetectedJourneyEvent,
  Journey,
  TravelMode,
  TrustedContact,
} from '../types/sentra';

interface JourneyGuardianModuleProps {
  activeJourney: Journey | null;
  contacts: TrustedContact[];
  mapsEnabled: boolean;
  userCoords: { lat: number; lng: number } | null;
  onRequestLocation: () => void;
  onStartJourney: (input: {
    destination: string;
    originLabel: string;
    travelMode: TravelMode;
    expectedArrivalAt: string;
    isSimulated: boolean;
    sharedWithContactIds: string[];
    checkInIntervalMins: number;
    routeSummary?: string;
  }) => Promise<void>;
  onCheckInSafe: (journey: Journey) => Promise<void>;
  onConfirmArrival: (journey: Journey) => Promise<void>;
  onTriggerEvent: (
    journey: Journey,
    eventType: DetectedJourneyEvent,
    message: string
  ) => Promise<void>;
  onDismissEvent: (journey: Journey) => Promise<void>;
  onEscalateEmergency: (
    triggerType: 'missed_checkin' | 'journey_event',
    notes: string
  ) => Promise<void>;
  onOpenTrustedCircle: () => void;
}

const EVENT_COPY: Record<
  Exclude<DetectedJourneyEvent, 'none'>,
  { title: string; prompt: string }
> = {
  unexpected_route_change: {
    title: 'Unexpected Route Change Detected',
    prompt:
      'Your path appears to deviate from the expected corridor. Is this detour expected?',
  },
  unexpected_stop: {
    title: 'Unexpected Stop Detected',
    prompt:
      'Movement paused longer than expected before your destination. Is everything okay?',
  },
  missed_checkin: {
    title: 'Missed Safety Check-In',
    prompt:
      'Your scheduled check-in interval elapsed without confirmation. Please confirm you are safe.',
  },
  delayed_arrival: {
    title: 'Delayed Arrival Alert',
    prompt:
      'Your expected arrival time has passed. Would you like to update your status or notify contacts?',
  },
};

interface GmpPolyline {
  setOptions: (opts: { strokeColor?: string; strokeWeight?: number }) => void;
  setMap: (map: unknown) => void;
}

interface GmpLatLngBounds {
  extend?: (latLng: unknown) => void;
}

// Inner map route renderer using modern Route.computeRoutes (never DirectionsService)
const GoogleRouteRenderer: React.FC<{
  origin: { lat: number; lng: number };
  destination: string;
  travelMode: TravelMode;
  onRouteComputed: (summary: string) => void;
}> = ({ origin, destination, travelMode, onRouteComputed }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<GmpPolyline[]>([]);

  useEffect(() => {
    if (!routesLib || !map || !destination) return;
    let cancelled = false;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    const mappedMode =
      travelMode === 'WALKING'
        ? 'WALKING'
        : travelMode === 'TRANSIT'
          ? 'TRANSIT'
          : 'DRIVING';

    const request = {
      origin,
      destination,
      travelMode: mappedMode,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    const RouteCls = (routesLib as unknown as {
      Route?: {
        computeRoutes: (req: unknown) => Promise<{
          routes: Array<{
            createPolylines: () => GmpPolyline[];
            viewport?: GmpLatLngBounds;
            distanceMeters?: number;
            durationMillis?: number;
          }>;
        }>;
      };
    }).Route;

    if (!RouteCls?.computeRoutes) return;

    RouteCls.computeRoutes(request)
      .then(({ routes }) => {
        if (cancelled || !routes || routes.length === 0) return;
        const primary = routes[0];
        const lines = primary.createPolylines();
        lines.forEach((p) => {
          p.setOptions({
            strokeColor: '#8B5CF6',
            strokeWeight: 5,
          });
          p.setMap(map);
        });
        polylinesRef.current = lines;
        if (primary.viewport) {
          map.fitBounds(primary.viewport);
        }
        const km = ((primary.distanceMeters ?? 0) / 1000).toFixed(1);
        const mins = Math.round((primary.durationMillis ?? 0) / 60000);
        onRouteComputed(`${km} km · approx. ${mins} min via Google Routes`);
      })
      .catch((err) => {
        console.warn('Route computation notice:', err);
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routesLib, map, origin, destination, travelMode, onRouteComputed]);

  return null;
};

export const JourneyGuardianModule: React.FC<JourneyGuardianModuleProps> = ({
  activeJourney,
  contacts,
  mapsEnabled,
  userCoords,
  onRequestLocation,
  onStartJourney,
  onCheckInSafe,
  onConfirmArrival,
  onTriggerEvent,
  onDismissEvent,
  onEscalateEmergency,
  onOpenTrustedCircle,
}) => {
  const [destination, setDestination] = useState('');
  const [originLabel, setOriginLabel] = useState('');
  const [travelMode, setTravelMode] = useState<TravelMode>('CAB');
  const [etaMinutes, setEtaMinutes] = useState(25);
  const [checkInInterval, setCheckInInterval] = useState(10);
  const [selectedContacts, setSelectedContacts] = useState<string[]>(
    contacts.filter((c) => c.notifyOnJourney).map((c) => c.id)
  );
  const [useSimulated, setUseSimulated] = useState(!mapsEnabled || !userCoords);
  const [starting, setStarting] = useState(false);
  const [computedRouteSummary, setComputedRouteSummary] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(600);

  // Countdown check-in timer for active journey
  useEffect(() => {
    if (!activeJourney || activeJourney.status !== 'active') return;
    setSecondsLeft(activeJourney.checkInIntervalMins * 60);
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeJourney?.id, activeJourney?.checkInIntervalMins, activeJourney?.status]);

  const toggleContact = (id: string) => {
    setSelectedContacts((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) return;
    setStarting(true);
    try {
      const etaIso = new Date(Date.now() + etaMinutes * 60000).toISOString();
      await onStartJourney({
        destination: destination.trim(),
        originLabel:
          originLabel.trim() ||
          (userCoords
            ? `GPS ${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)}`
            : 'Demonstration Origin'),
        travelMode,
        expectedArrivalAt: etaIso,
        isSimulated: useSimulated || !userCoords,
        sharedWithContactIds: selectedContacts,
        checkInIntervalMins: checkInInterval,
        routeSummary:
          computedRouteSummary ||
          `${travelMode} · Est. ${etaMinutes} min (${useSimulated || !userCoords ? 'Simulated Demo' : 'Live Location'})`,
      });
      setDestination('');
    } finally {
      setStarting(false);
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Start or Active Journey Control */}
      <div className="lg:col-span-5 space-y-5">
        {!activeJourney ? (
          <form
            onSubmit={handleStart}
            className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-5"
          >
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-white">
                Start Monitored Journey
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Set destination, check-in cadence, and trusted contact sharing.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Destination *
              </label>
              <input
                type="text"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="e.g., Mission District · 18th St, San Francisco"
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Starting Point
                </label>
                <button
                  type="button"
                  onClick={onRequestLocation}
                  className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
                >
                  {userCoords ? 'Location Granted' : 'Request Browser GPS'}
                </button>
              </div>
              <input
                type="text"
                value={originLabel}
                onChange={(e) => setOriginLabel(e.target.value)}
                placeholder={
                  userCoords
                    ? `${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)}`
                    : 'Current street or transit station'
                }
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Travel Mode
                </label>
                <select
                  value={travelMode}
                  onChange={(e) => setTravelMode(e.target.value as TravelMode)}
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value="WALKING">Walking</option>
                  <option value="CAB">Cab / Rideshare</option>
                  <option value="TRANSIT">Public Transit</option>
                  <option value="DRIVING">Driving</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  ETA (mins)
                </label>
                <input
                  type="number"
                  min={5}
                  max={360}
                  value={etaMinutes}
                  onChange={(e) => setEtaMinutes(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Check-in
                </label>
                <select
                  value={checkInInterval}
                  onChange={(e) => setCheckInInterval(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value={5}>5 min</option>
                  <option value={10}>10 min</option>
                  <option value={15}>15 min</option>
                  <option value={30}>30 min</option>
                </select>
              </div>
            </div>

            {/* Tracking Mode Clarity */}
            <div className="rounded-xl bg-[#080B16]/80 border border-white/10 p-3.5 space-y-2">
              <div className="text-xs font-medium text-white">
                Tracking Mode
              </div>
              <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                <input
                  type="radio"
                  checked={!useSimulated && Boolean(userCoords)}
                  disabled={!userCoords}
                  onChange={() => setUseSimulated(false)}
                  className="accent-[#8B5CF6]"
                />
                <span>
                  Live Browser Location{' '}
                  {!userCoords && '(Grant browser GPS above to enable)'}
                </span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                <input
                  type="radio"
                  checked={useSimulated || !userCoords}
                  onChange={() => setUseSimulated(true)}
                  className="accent-[#8B5CF6]"
                />
                <span>Simulated Demonstration Journey (Clearly Labelled)</span>
              </label>
            </div>

            {/* Share With Trusted Contacts */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#CBD5E1]">
                Share Journey With
              </div>
              {contacts.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  No contacts configured yet.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {contacts.map((c) => (
                    <label
                      key={c.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#080B16] border border-white/10 px-3 py-2 text-xs cursor-pointer"
                    >
                      <span className="text-white">
                        {c.name}{' '}
                        <span className="text-[#94A3B8]">
                          · {c.relationship}
                        </span>
                      </span>
                      <input
                        type="checkbox"
                        checked={selectedContacts.includes(c.id)}
                        onChange={() => toggleContact(c.id)}
                        className="accent-[#8B5CF6]"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={starting || !destination.trim()}
              className="w-full py-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {starting ? 'Starting Journey...' : 'Start Journey Guardian'}
            </button>
          </form>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-[#22D3EE]">
                  {activeJourney.isSimulated
                    ? 'Simulated Demonstration Journey'
                    : 'Live Monitored Journey'}{' '}
                  · {activeJourney.travelMode}
                </div>
                <h2 className="font-display text-xl font-bold text-white mt-1">
                  {activeJourney.destination}
                </h2>
              </div>
              {activeJourney.shareCode && (
                <div className="text-right">
                  <div className="text-[11px] text-[#94A3B8]">Share Code</div>
                  <div className="font-mono text-sm font-semibold text-white">
                    {activeJourney.shareCode}
                  </div>
                </div>
              )}
            </div>

            {/* Detected Event Alert */}
            {activeJourney.detectedEventType !== 'none' && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {
                      EVENT_COPY[activeJourney.detectedEventType].title
                    }
                  </span>
                </div>
                <p className="text-xs text-amber-100/90 leading-relaxed">
                  {activeJourney.detectedEventMessage ||
                    EVENT_COPY[activeJourney.detectedEventType].prompt}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onDismissEvent(activeJourney)}
                    className="px-3 py-1.5 rounded-lg bg-[#22C55E] hover:bg-emerald-500 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    Everything Is Okay
                  </button>
                  <button
                    type="button"
                    onClick={onOpenTrustedCircle}
                    className="px-3 py-1.5 rounded-lg border border-white/20 text-white text-xs font-medium cursor-pointer"
                  >
                    Contact Trusted Circle
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onEscalateEmergency(
                        activeJourney.detectedEventType === 'missed_checkin'
                          ? 'missed_checkin'
                          : 'journey_event',
                        `Journey alert for destination: ${activeJourney.destination}`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#EF4444] hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Escalate Emergency
                  </button>
                </div>
              </div>
            )}

            {/* Check-in Countdown & Metadata */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#080B16] border border-white/10 p-3.5">
                <div className="text-[#94A3B8] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#22D3EE]" />
                  Next Check-In
                </div>
                <div className="font-mono text-lg font-semibold text-white mt-1 tabular-nums">
                  {formatTimer(secondsLeft)}
                </div>
              </div>
              <div className="rounded-xl bg-[#080B16] border border-white/10 p-3.5">
                <div className="text-[#94A3B8]">Expected Arrival</div>
                <div className="font-mono text-sm font-semibold text-white mt-1 tabular-nums">
                  {new Date(activeJourney.expectedArrivalAt).toLocaleTimeString(
                    [],
                    { hour: '2-digit', minute: '2-digit' }
                  )}
                </div>
              </div>
            </div>

            {activeJourney.lastCheckInLabel && (
              <div className="text-xs text-[#94A3B8]">
                Last update: {activeJourney.lastCheckInLabel}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onCheckInSafe(activeJourney)}
                className="py-2.5 px-4 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                I&apos;m Safe · Check In Now
              </button>
              <button
                type="button"
                onClick={() => onConfirmArrival(activeJourney)}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#22C55E] hover:bg-emerald-500 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Confirm Safe Arrival
              </button>
            </div>

            {/* Event Detection Simulation Controls */}
            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <div className="text-xs font-medium text-[#94A3B8]">
                Test Intelligent Event Detection Scenarios
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['unexpected_route_change', 'Route Change'],
                    ['unexpected_stop', 'Unexpected Stop'],
                    ['missed_checkin', 'Missed Check-In'],
                    ['delayed_arrival', 'Delayed Arrival'],
                  ] as const
                ).map(([type, label]) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      onTriggerEvent(
                        activeJourney,
                        type,
                        EVENT_COPY[type].prompt
                      )
                    }
                    className="px-3 py-2 rounded-lg border border-white/10 bg-[#080B16] hover:border-amber-400/50 text-xs text-[#CBD5E1] transition-colors cursor-pointer text-left"
                  >
                    Simulate {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right: Live Google Maps or Clearly Labelled Simulated Route View */}
      <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#101629] overflow-hidden flex flex-col min-h-[480px]">
        <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-white">
            <Navigation className="w-4 h-4 text-[#22D3EE]" />
            <span>
              {mapsEnabled && userCoords && (!activeJourney || !activeJourney.isSimulated)
                ? 'Live Google Maps Route & Location'
                : 'Simulated Route Visualization · Demonstration Mode'}
            </span>
          </div>
          {!userCoords && (
            <button
              type="button"
              onClick={onRequestLocation}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              Enable Browser Location
            </button>
          )}
        </div>

        {mapsEnabled && userCoords ? (
          <div className="relative flex-1 min-h-[420px]">
            <GoogleMap
              defaultCenter={userCoords}
              defaultZoom={14}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              disableDefaultUI={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '440px' }}
            >
              <AdvancedMarker position={userCoords}>
                <Pin
                  background="#22D3EE"
                  glyphColor="#080B16"
                  borderColor="#080B16"
                />
              </AdvancedMarker>

              {activeJourney && !activeJourney.isSimulated && (
                <GoogleRouteRenderer
                  origin={userCoords}
                  destination={activeJourney.destination}
                  travelMode={activeJourney.travelMode}
                  onRouteComputed={setComputedRouteSummary}
                />
              )}
            </GoogleMap>
          </div>
        ) : (
          <div className="flex-1 p-6 flex flex-col justify-between bg-[#080B16]/70">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>
                {mapsEnabled
                  ? 'Browser location permission is not active. Grant GPS permission or run a clearly labelled simulated journey.'
                  : 'Google Maps API key not configured. Showing non-fabricated demonstration corridor.'}
              </span>
            </div>

            {/* Clean SVG Route Diagram */}
            <div className="my-6 rounded-xl border border-white/10 bg-[#101629]/80 p-6">
              <svg
                viewBox="0 0 600 180"
                className="w-full h-40"
                aria-label="Demonstration route corridor"
              >
                <path
                  d="M 60 130 C 160 130, 210 55, 320 75 C 420 92, 470 48, 540 50"
                  fill="none"
                  stroke="rgba(139,92,246,0.35)"
                  strokeWidth="4"
                  strokeDasharray="8 6"
                />
                <path
                  d="M 60 130 C 160 130, 210 55, 320 75"
                  fill="none"
                  stroke="#22D3EE"
                  strokeWidth="4"
                />
                <circle cx="60" cy="130" r="8" fill="#8B5CF6" />
                <circle cx="320" cy="75" r="9" fill="#22D3EE" />
                <circle cx="540" cy="50" r="8" fill="#22C55E" />
                <text x="40" y="158" fill="#94A3B8" fontSize="11">
                  Origin
                </text>
                <text x="275" y="102" fill="#F8FAFC" fontSize="11">
                  {activeJourney ? 'Active Check-In Point' : 'Checkpoint'}
                </text>
                <text x="485" y="34" fill="#22C55E" fontSize="11">
                  Destination
                </text>
              </svg>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[#101629] border border-white/10 p-3">
                <div className="text-[#94A3B8]">Origin</div>
                <div className="text-white font-medium mt-0.5 truncate">
                  {activeJourney?.originLabel || 'Awaiting Journey'}
                </div>
              </div>
              <div className="rounded-xl bg-[#101629] border border-white/10 p-3">
                <div className="text-[#94A3B8]">Route Status</div>
                <div className="text-white font-medium mt-0.5 truncate">
                  {activeJourney?.routeSummary || 'Demo Corridor Ready'}
                </div>
              </div>
              <div className="rounded-xl bg-[#101629] border border-white/10 p-3 flex items-center justify-between">
                <div>
                  <div className="text-[#94A3B8]">Shared With</div>
                  <div className="text-white font-medium mt-0.5 tabular-nums">
                    {activeJourney?.sharedWithContactIds?.length ?? 0} contacts
                  </div>
                </div>
                <Users className="w-4 h-4 text-[#8B5CF6]" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
