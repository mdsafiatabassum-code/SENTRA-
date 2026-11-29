import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  EyeOff,
  History,
  MapPin,
  MessageSquarePlus,
  Navigation,
  Phone,
  Radio,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  ContactResponseStatus,
  EmergencyEvent,
  EmergencyTriggerType,
  Journey,
  RescueRelay,
  TrustedContact,
} from '../types/sentra';

interface RescueRelayModuleProps {
  emergencies: EmergencyEvent[];
  activeEmergency: EmergencyEvent | null;
  sharedRelays: RescueRelay[];
  contacts: TrustedContact[];
  activeJourney: Journey | null;
  currentLocationLabel: string;
  currentAccuracyMeters: number | null;
  currentLocationCapturedAt: string | null;
  locationHasGps: boolean;
  isDemo: boolean;
  discreetMode: boolean;
  userName: string;
  userEmail: string;
  onRequestLocation: () => void;
  onActivateRelay: (input: {
    triggerType: EmergencyTriggerType;
    isDiscreet: boolean;
    notes: string;
    selectedContactIds: string[];
  }) => Promise<void>;
  onConfirmAndNotify: (emergency: EmergencyEvent, selectedIds: string[], notes?: string) => Promise<void>;
  onCancelEmergency: (emergencyId: string) => Promise<void>;
  onContactResponse: (
    emergency: EmergencyEvent,
    contactId: string,
    status: ContactResponseStatus,
    note?: string
  ) => Promise<void>;
  onRespondAsAuthorizedContact: (
    relay: RescueRelay,
    status: ContactResponseStatus,
    note?: string
  ) => Promise<void>;
  onPostRelayUpdate: (emergency: EmergencyEvent, message: string) => Promise<void>;
  onPostSharedRelayUpdate: (relay: RescueRelay, message: string) => Promise<void>;
  onResolveEmergency: (emergencyId: string, notes: string) => Promise<void>;
  onRefreshLocationOnEmergency: (emergency: EmergencyEvent) => Promise<void>;
}

const TRIGGER_LABELS: Record<EmergencyTriggerType, string> = {
  manual_sos: 'Manual SOS Hold',
  discreet_sos: 'Discreet Silent Trigger',
  ai_escalation: 'SENTRA AI Escalation',
  missed_checkin: 'Missed Safety Check-In',
  journey_event: 'Journey Deviation / Stop Alert',
};

const RESPONSE_STYLES: Record<
  ContactResponseStatus,
  { label: string; textClass: string; borderClass: string }
> = {
  pending: {
    label: 'Awaiting Response',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/30',
  },
  acknowledged: {
    label: 'Acknowledged · Received Alert',
    textClass: 'text-[#22D3EE]',
    borderClass: 'border-[#22D3EE]/40',
  },
  responding: {
    label: 'Responding · Taking Responsibility',
    textClass: 'text-[#22C55E]',
    borderClass: 'border-[#22C55E]/50',
  },
  unable: {
    label: 'Unable to Respond',
    textClass: 'text-[#94A3B8]',
    borderClass: 'border-white/15',
  },
};

function formatElapsed(iso?: string): string {
  if (!iso) return '00:00';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const RescueRelayModule: React.FC<RescueRelayModuleProps> = ({
  emergencies,
  activeEmergency,
  sharedRelays,
  contacts,
  activeJourney,
  currentLocationLabel,
  currentAccuracyMeters,
  currentLocationCapturedAt,
  locationHasGps,
  isDemo,
  discreetMode,
  userName,
  userEmail,
  onRequestLocation,
  onActivateRelay,
  onConfirmAndNotify,
  onCancelEmergency,
  onContactResponse,
  onRespondAsAuthorizedContact,
  onPostRelayUpdate,
  onPostSharedRelayUpdate,
  onResolveEmergency,
  onRefreshLocationOnEmergency,
}) => {
  const [tab, setTab] = useState<'my-relay' | 'incoming-relays'>('my-relay');
  const [selectedIds, setSelectedIds] = useState<string[]>(
    contacts.filter((c) => c.notifyOnSos).map((c) => c.id)
  );
  const [triggerType, setTriggerType] = useState<EmergencyTriggerType>('manual_sos');
  const [activateNotes, setActivateNotes] = useState('');
  const [useDiscreet, setUseDiscreet] = useState(discreetMode);
  const [busy, setBusy] = useState(false);

  const [updateText, setUpdateText] = useState('');
  const [sharedUpdateText, setSharedUpdateText] = useState('');
  const [confirmResolveOpen, setConfirmResolveOpen] = useState(false);
  const [resolveNotes, setResolveNotes] = useState('');
  const [elapsedLabel, setElapsedLabel] = useState('00:00');
  const [selectedPastId, setSelectedPastId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedIds((prev) => {
      const validPrev = prev.filter((id) => contacts.some((c) => c.id === id));
      if (validPrev.length > 0) return validPrev;
      return contacts.filter((c) => c.notifyOnSos).map((c) => c.id);
    });
  }, [contacts]);

  useEffect(() => {
    if (!activeEmergency?.createdAt) return;
    setElapsedLabel(formatElapsed(activeEmergency.createdAt));
    const timer = window.setInterval(() => {
      setElapsedLabel(formatElapsed(activeEmergency.createdAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeEmergency?.id, activeEmergency?.createdAt]);

  const toggleContact = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const pastEmergencies = emergencies.filter(
    (e) => e.status === 'resolved' || e.status === 'cancelled'
  );
  const inspectedPast =
    pastEmergencies.find((e) => e.id === selectedPastId) || pastEmergencies[0] || null;

  const displayedEmergency = activeEmergency || null;

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onActivateRelay({
        triggerType: useDiscreet ? 'discreet_sos' : triggerType,
        isDiscreet: useDiscreet,
        notes: activateNotes.trim(),
        selectedContactIds: selectedIds,
      });
      setActivateNotes('');
    } finally {
      setBusy(false);
    }
  };

  const handleSendUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayedEmergency || !updateText.trim()) return;
    setBusy(true);
    try {
      await onPostRelayUpdate(displayedEmergency, updateText.trim());
      setUpdateText('');
    } finally {
      setBusy(false);
    }
  };

  const respondingContacts = (displayedEmergency?.contactResponses || []).filter(
    (c) => c.responseStatus === 'responding'
  );
  const acknowledgedContacts = (displayedEmergency?.contactResponses || []).filter(
    (c) => c.responseStatus === 'acknowledged'
  );

  return (
    <div className="space-y-6">
      {/* Header & View Switcher */}
      <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#22D3EE]" />
            SENTRA Rescue Relay
          </h2>
          <p className="text-xs text-[#94A3B8] max-w-2xl">
            Organised emergency coordination showing who was notified, who has
            acknowledged receipt, and who has taken primary responsibility for
            helping—without overlapping confusion.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#080B16] border border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => setTab('my-relay')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'my-relay'
                ? 'bg-[#8B5CF6] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            My Emergency Relay
          </button>
          <button
            type="button"
            onClick={() => setTab('incoming-relays')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'incoming-relays'
                ? 'bg-[#8B5CF6] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Contact Response View ({sharedRelays.length})
          </button>
        </div>
      </div>

      {tab === 'incoming-relays' ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-white">
                Authorized Trusted-Contact Relay Queue
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Active Rescue Relays shared explicitly with{' '}
                <span className="font-mono text-[#CBD5E1]">
                  {userEmail || 'your account'}
                </span>
                . Only contacts listed by the user can view location and submit a
                response status.
              </p>
            </div>

            {sharedRelays.length === 0 ? (
              <div className="rounded-xl bg-[#080B16] border border-white/10 p-6 text-xs text-[#94A3B8]">
                No Rescue Relay alerts are currently shared with your email
                address. When someone adds your email to their Trusted Circle and
                activates an emergency relay, it will appear here in real time.
              </div>
            ) : (
              <div className="space-y-5">
                {sharedRelays.map((relay) => (
                  <div
                    key={relay.relayId}
                    className="rounded-2xl border border-[#EF4444]/40 bg-[#080B16] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="text-xs font-mono text-red-400">
                          Incident {relay.incidentCode} · {relay.status.replace('_', ' ')}
                        </div>
                        <h4 className="font-display text-lg font-bold text-white mt-0.5">
                          {relay.ownerName} requested assistance
                        </h4>
                        <div className="text-xs text-[#94A3B8] mt-1">
                          {TRIGGER_LABELS[relay.triggerType]} ·{' '}
                          {relay.locationMode === 'live_session'
                            ? 'Live Session Location'
                            : 'Last Known Location'}
                          : {relay.locationLabel}
                        </div>
                      </div>

                      {relay.primaryResponderName && (
                        <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-3.5 py-2 text-xs text-[#22C55E] font-medium">
                          Primary Responder: {relay.primaryResponderName}
                        </div>
                      )}
                    </div>

                    {relay.status !== 'resolved' && relay.status !== 'cancelled' && (
                      <div className="space-y-3 pt-2 border-t border-white/10">
                        <div className="text-xs font-medium text-[#CBD5E1]">
                          Submit Your Response Status
                        </div>
                        <div className="flex flex-wrap gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              onRespondAsAuthorizedContact(relay, 'acknowledged')
                            }
                            className="px-4 py-2 rounded-xl border border-[#22D3EE]/40 bg-[#22D3EE]/10 hover:bg-[#22D3EE]/20 text-[#22D3EE] text-xs font-semibold cursor-pointer"
                          >
                            1. Acknowledge · Received Alert
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onRespondAsAuthorizedContact(relay, 'responding')
                            }
                            className="px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-emerald-500 text-slate-950 text-xs font-semibold cursor-pointer"
                          >
                            2. Responding · Taking Responsibility
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onRespondAsAuthorizedContact(relay, 'unable')
                            }
                            className="px-4 py-2 rounded-xl border border-white/15 bg-[#101629] hover:border-white/30 text-[#CBD5E1] text-xs font-medium cursor-pointer"
                          >
                            3. Unable to Respond
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={sharedUpdateText}
                            onChange={(e) => setSharedUpdateText(e.target.value)}
                            placeholder="Share a coordination note (e.g., Calling now / On my way)..."
                            className="flex-1 min-w-[220px] rounded-xl bg-[#101629] border border-white/10 px-3.5 py-2 text-xs text-white"
                          />
                          <button
                            type="button"
                            disabled={!sharedUpdateText.trim()}
                            onClick={async () => {
                              await onPostSharedRelayUpdate(relay, sharedUpdateText.trim());
                              setSharedUpdateText('');
                            }}
                            className="px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Post Update
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : displayedEmergency ? (
        <div className="space-y-6">
          {/* Active Emergency Coordination Top Card */}
          <div className="rounded-2xl border border-[#EF4444]/40 bg-[#101629] p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-red-400">
                  <ShieldAlert className="w-4 h-4" />
                  <span>
                    Incident {displayedEmergency.incidentCode || displayedEmergency.id}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {displayedEmergency.status === 'confirming'
                      ? 'Awaiting Confirmation'
                      : displayedEmergency.status === 'contacts_notified'
                        ? 'Contacts Notified · Relay Active'
                        : 'Escalation Active'}
                  </span>
                  {displayedEmergency.isDiscreet && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#8B5CF6]">Discreet Mode</span>
                    </>
                  )}
                </div>
                <h3 className="font-display text-xl font-bold text-white">
                  {TRIGGER_LABELS[displayedEmergency.triggerType]}
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  Activated for {userName} ·{' '}
                  {displayedEmergency.createdAt
                    ? new Date(displayedEmergency.createdAt).toLocaleString()
                    : 'Just now'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="rounded-xl bg-[#080B16] border border-white/10 px-4 py-2 text-right">
                  <div className="text-[11px] text-[#94A3B8]">Time Active</div>
                  <div className="font-mono text-base font-bold text-white tabular-nums">
                    {elapsedLabel}
                  </div>
                </div>

                {displayedEmergency.status === 'confirming' ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        await onConfirmAndNotify(
                          displayedEmergency,
                          selectedIds,
                          displayedEmergency.notes
                        );
                        setBusy(false);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#EF4444] hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm &amp; Notify Selected Contacts
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onCancelEmergency(displayedEmergency.id)}
                      className="px-4 py-2.5 rounded-xl border border-white/15 bg-[#080B16] text-xs text-white cursor-pointer"
                    >
                      Cancel Alert
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmResolveOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#22C55E] hover:bg-emerald-500 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Mark Safe &amp; Resolve
                  </button>
                )}
              </div>
            </div>

            {/* Resolution Confirmation Prompt */}
            {confirmResolveOpen && (
              <div className="rounded-xl border border-[#22C55E]/40 bg-[#080B16] p-4 space-y-3">
                <div className="text-sm font-semibold text-white">
                  Confirm Closing Incident{' '}
                  {displayedEmergency.incidentCode || displayedEmergency.id}
                </div>
                <p className="text-xs text-[#94A3B8]">
                  Only mark resolved once you are in a safe situation. The full
                  chronological timeline will be preserved in History &amp;
                  Rescue Relay logs.
                </p>
                <input
                  type="text"
                  value={resolveNotes}
                  onChange={(e) => setResolveNotes(e.target.value)}
                  placeholder="Optional closure note (e.g., Reached home safely with Maya)..."
                  className="w-full rounded-xl bg-[#101629] border border-white/10 px-3.5 py-2 text-xs text-white"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await onResolveEmergency(
                        displayedEmergency.id,
                        resolveNotes.trim() || displayedEmergency.notes || ''
                      );
                      setConfirmResolveOpen(false);
                      setResolveNotes('');
                      setBusy(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-emerald-500 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    Confirm Emergency Resolved
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResolveOpen(false)}
                    className="px-4 py-2 rounded-xl border border-white/15 text-xs text-[#CBD5E1] cursor-pointer"
                  >
                    Keep Relay Active
                  </button>
                </div>
              </div>
            )}

            {/* Primary Responder & Location & Journey Grid */}
            <div className="grid md:grid-cols-3 gap-4 text-xs">
              <div className="rounded-xl bg-[#080B16]/85 border border-white/10 p-4 space-y-2">
                <div className="flex items-center justify-between text-[#94A3B8]">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#22D3EE]" />
                    {displayedEmergency.locationMode === 'live_session'
                      ? 'Live Session Location'
                      : 'Last Known Location'}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      onRequestLocation();
                      await onRefreshLocationOnEmergency(displayedEmergency);
                    }}
                    className="text-[#22D3EE] hover:underline cursor-pointer"
                  >
                    Refresh GPS
                  </button>
                </div>
                <div className="text-white font-medium leading-snug">
                  {displayedEmergency.locationLabel || currentLocationLabel}
                </div>
                <div className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                  {typeof displayedEmergency.locationAccuracyMeters === 'number'
                    ? `Accuracy ±${Math.round(displayedEmergency.locationAccuracyMeters)}m · `
                    : ''}
                  {displayedEmergency.locationCapturedAt
                    ? `Captured ${new Date(displayedEmergency.locationCapturedAt).toLocaleTimeString()}`
                    : 'Not continuously tracked'}
                </div>
              </div>

              <div className="rounded-xl bg-[#080B16]/85 border border-white/10 p-4 space-y-2">
                <div className="text-[#94A3B8] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#22C55E]" />
                  Response Responsibility
                </div>
                {displayedEmergency.primaryResponderName ? (
                  <>
                    <div className="text-sm font-bold text-[#22C55E]">
                      {displayedEmergency.primaryResponderName} is Responding
                    </div>
                    <div className="text-[#CBD5E1]">
                      {acknowledgedContacts.length} acknowledged ·{' '}
                      {respondingContacts.length} active responder
                      {respondingContacts.length === 1 ? '' : 's'}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-sm font-semibold text-amber-300">
                      No Contact Claimed Yet
                    </div>
                    <div className="text-[#94A3B8]">
                      First contact to tap Responding becomes primary coordinator.
                    </div>
                  </>
                )}
              </div>

              <div className="rounded-xl bg-[#080B16]/85 border border-white/10 p-4 space-y-2">
                <div className="text-[#94A3B8] flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-[#8B5CF6]" />
                  Linked Journey &amp; Emergency Services
                </div>
                <div className="text-white font-medium">
                  {displayedEmergency.journeyDestination
                    ? `${displayedEmergency.journeyMode || 'Trip'} → ${displayedEmergency.journeyDestination}`
                    : 'No active journey linked'}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-amber-300">
                    No auto police dispatch
                  </span>
                  <a
                    href="tel:112"
                    className="inline-flex items-center gap-1 text-red-400 hover:underline font-semibold"
                  >
                    <Phone className="w-3 h-3" />
                    Call 112 / 911
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Middle Grid: Contact Coordination Cards + Activity Feed & Chronological Timeline */}
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left: Trusted Contacts Delivery & Acknowledgement Status */}
            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#8B5CF6]" />
                  Trusted Contact Response Coordination
                </h3>
                <span className="text-[11px] font-mono text-[#22D3EE]">
                  {isDemo
                    ? 'Demo Simulation · Simulate contact actions'
                    : 'Authorized Circle Only'}
                </span>
              </div>

              {(!displayedEmergency.contactResponses ||
                displayedEmergency.contactResponses.length === 0) ? (
                <div className="rounded-xl bg-[#080B16] border border-white/10 p-5 text-xs text-[#94A3B8]">
                  No trusted contacts attached to this alert. Add contacts in
                  Trusted Circle to coordinate acknowledgements.
                </div>
              ) : (
                <div className="space-y-3">
                  {displayedEmergency.contactResponses.map((cr) => {
                    const style = RESPONSE_STYLES[cr.responseStatus];
                    return (
                      <div
                        key={cr.contactId}
                        className={`rounded-xl border ${style.borderClass} bg-[#080B16]/85 p-4 space-y-3`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-white">
                              {cr.contactName}{' '}
                              <span className="text-xs font-normal text-[#94A3B8]">
                                · {cr.relationship}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-[#94A3B8] mt-0.5">
                              Delivery:{' '}
                              {cr.deliveryStatus === 'simulated_queued'
                                ? 'Simulated Alert Logged (no real SMS)'
                                : cr.deliveryStatus === 'shared_in_app'
                                  ? 'Shared via In-App Relay'
                                  : cr.deliveryStatus === 'notified'
                                    ? 'Notification Logged'
                                    : 'Pending Send'}
                            </div>
                          </div>

                          <div className={`text-xs font-semibold ${style.textClass}`}>
                            {style.label}
                          </div>
                        </div>

                        {cr.note && (
                          <div className="text-xs text-[#CBD5E1] bg-[#101629] rounded-lg px-3 py-2 border border-white/10">
                            {cr.note}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-[11px] text-[#94A3B8] mr-1">
                            {isDemo ? 'Simulate reply:' : 'Update status:'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onContactResponse(
                                displayedEmergency,
                                cr.contactId,
                                'acknowledged'
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                              cr.responseStatus === 'acknowledged'
                                ? 'bg-[#22D3EE] text-slate-950 border-[#22D3EE]'
                                : 'border-white/15 text-[#CBD5E1] hover:border-[#22D3EE]'
                            }`}
                          >
                            Acknowledge
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onContactResponse(
                                displayedEmergency,
                                cr.contactId,
                                'responding',
                                'Taking responsibility to assist.'
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                              cr.responseStatus === 'responding'
                                ? 'bg-[#22C55E] text-slate-950 border-[#22C55E]'
                                : 'border-white/15 text-[#CBD5E1] hover:border-[#22C55E]'
                            }`}
                          >
                            Responding
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onContactResponse(
                                displayedEmergency,
                                cr.contactId,
                                'unable'
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                              cr.responseStatus === 'unable'
                                ? 'bg-white/20 text-white border-white/30'
                                : 'border-white/15 text-[#94A3B8] hover:border-white/30'
                            }`}
                          >
                            Unable to Respond
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Activity Update Form */}
              <form
                onSubmit={handleSendUpdate}
                className="pt-3 border-t border-white/10 space-y-2.5"
              >
                <div className="text-xs font-medium text-[#CBD5E1] flex items-center gap-1.5">
                  <MessageSquarePlus className="w-3.5 h-3.5 text-[#22D3EE]" />
                  Share Live Relay Update
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Inside open lit storefront',
                    'Cannot speak aloud — text only',
                    'Moving toward Safe Exit location',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onPostRelayUpdate(displayedEmergency, preset)}
                      className="px-2.5 py-1 rounded-lg bg-[#080B16] border border-white/10 hover:border-[#8B5CF6] text-[11px] text-[#CBD5E1] cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={updateText}
                    onChange={(e) => setUpdateText(e.target.value)}
                    placeholder="Add brief update visible only to authorized contacts..."
                    className="flex-1 rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2 text-xs text-white placeholder:text-[#64748B]"
                  />
                  <button
                    type="submit"
                    disabled={busy || !updateText.trim()}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </button>
                </div>
              </form>
            </div>

            {/* Right: Chronological Emergency Timeline + Latest Updates */}
            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#22D3EE]" />
                  Chronological Emergency Timeline
                </h3>
                <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                  {(displayedEmergency.timeline || []).length} events
                </span>
              </div>

              <div className="space-y-3">
                {(displayedEmergency.timeline || []).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-3 rounded-xl bg-[#080B16]/80 border border-white/10 px-4 py-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="text-white font-medium">{entry.label}</div>
                      <div className="text-[#94A3B8]">Actor: {entry.actor}</div>
                    </div>
                    <div className="font-mono text-[11px] text-[#22D3EE] tabular-nums shrink-0">
                      {new Date(entry.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {displayedEmergency.relayUpdates &&
                displayedEmergency.relayUpdates.length > 0 && (
                  <div className="pt-4 border-t border-white/10 space-y-2.5">
                    <div className="text-xs font-semibold text-white">
                      Coordination Notes
                    </div>
                    {displayedEmergency.relayUpdates.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-xs flex items-start justify-between gap-3"
                      >
                        <div>
                          <span className="font-semibold text-[#22D3EE]">
                            {u.authorName}:{' '}
                          </span>
                          <span className="text-[#CBD5E1]">{u.message}</span>
                        </div>
                        <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums shrink-0">
                          {new Date(u.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
            </div>
          </div>
        </div>
      ) : (
        /* No Active Emergency: Launch Rescue Relay + Inspect Past Relays */
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleActivate}
            className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-[#22C55E]">
                <ShieldCheck className="w-4 h-4" />
                <span>No Active Emergency · Relay Ready</span>
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                Activate Rescue Relay
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Creates a unique incident ID, attaches your available location
                and active journey, and coordinates responses across selected
                trusted contacts.
                {isDemo && ' (Demonstration Mode — simulated local alerts)'}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Situation Type
                </label>
                <select
                  value={triggerType}
                  onChange={(e) =>
                    setTriggerType(e.target.value as EmergencyTriggerType)
                  }
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2.5 text-xs text-white"
                >
                  <option value="manual_sos">Manual SOS Alert</option>
                  <option value="discreet_sos">Discreet Silent Trigger</option>
                  <option value="journey_event">Journey / Route Concern</option>
                  <option value="missed_checkin">Missed Safety Check-In</option>
                  <option value="ai_escalation">AI Companion Escalation</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Visibility Mode
                </label>
                <button
                  type="button"
                  onClick={() => setUseDiscreet(!useDiscreet)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs cursor-pointer ${
                    useDiscreet
                      ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-white'
                      : 'border-white/10 bg-[#080B16] text-[#CBD5E1]'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <EyeOff className="w-3.5 h-3.5" />
                    {useDiscreet ? 'Discreet Mode On' : 'Standard Mode'}
                  </span>
                  <span className="font-mono text-[11px]">
                    {useDiscreet ? 'Quiet' : 'Alert'}
                  </span>
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-[#080B16]/85 border border-white/10 p-3.5 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="text-[#94A3B8]">
                  {locationHasGps
                    ? 'Live Session Location Ready'
                    : 'Last Known / Labelled Location'}
                </div>
                <div className="text-white font-medium mt-0.5">
                  {currentLocationLabel}
                </div>
                {currentAccuracyMeters !== null && currentLocationCapturedAt && (
                  <div className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                    ±{Math.round(currentAccuracyMeters)}m · Captured{' '}
                    {new Date(currentLocationCapturedAt).toLocaleTimeString()}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onRequestLocation}
                className="text-xs text-[#22D3EE] hover:underline shrink-0 cursor-pointer"
              >
                {locationHasGps ? 'Refresh GPS' : 'Enable GPS'}
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[#CBD5E1]">
                Select Trusted Contacts for This Relay ({selectedIds.length})
              </div>
              {contacts.length === 0 ? (
                <div className="rounded-xl bg-[#080B16] border border-white/10 p-3 text-xs text-[#94A3B8]">
                  No trusted contacts added yet. Visit Trusted Circle to add
                  contacts.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {contacts.map((c) => (
                    <label
                      key={c.id}
                      className="flex items-center justify-between rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2 text-xs cursor-pointer"
                    >
                      <span className="text-white">
                        {c.name}{' '}
                        <span className="text-[#94A3B8]">
                          · {c.relationship}
                        </span>
                      </span>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c.id)}
                        onChange={() => toggleContact(c.id)}
                        className="accent-[#8B5CF6]"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Assistance Context (optional)
              </label>
              <textarea
                rows={2}
                value={activateNotes}
                onChange={(e) => setActivateNotes(e.target.value)}
                placeholder="e.g., Waiting inside pharmacy lobby on 18th St; prefer silent text updates..."
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2 text-xs text-white placeholder:text-[#64748B]"
              />
            </div>

            {activeJourney && (
              <div className="text-xs text-[#22D3EE] flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5" />
                Will automatically attach active journey to{' '}
                {activeJourney.destination}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[#EF4444] hover:bg-red-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy
                ? 'Creating Incident...'
                : isDemo
                  ? 'Start Demonstration Rescue Relay'
                  : 'Initiate Rescue Relay Escalation'}
            </button>
          </form>

          {/* Right: Past Resolved Rescue Relay Archive */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#8B5CF6]" />
                Past Rescue Relay Records
              </h3>
              <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                {pastEmergencies.length} closed
              </span>
            </div>

            {pastEmergencies.length === 0 ? (
              <div className="rounded-xl bg-[#080B16] border border-white/10 p-6 text-xs text-[#94A3B8]">
                Resolved or cancelled Rescue Relay incidents will appear here
                with their full chronological timelines.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {pastEmergencies.slice(0, 6).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedPastId(item.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                        inspectedPast?.id === item.id
                          ? 'bg-[#8B5CF6] text-white border-[#8B5CF6]'
                          : 'bg-[#080B16] text-[#CBD5E1] border-white/10 hover:border-white/25'
                      }`}
                    >
                      {item.incidentCode || item.id.slice(0, 10)} · {item.status}
                    </button>
                  ))}
                </div>

                {inspectedPast && (
                  <div className="rounded-xl bg-[#080B16]/85 border border-white/10 p-5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        {inspectedPast.incidentCode || inspectedPast.id} ·{' '}
                        {TRIGGER_LABELS[inspectedPast.triggerType]}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          inspectedPast.status === 'resolved'
                            ? 'text-[#22C55E]'
                            : 'text-[#94A3B8]'
                        }`}
                      >
                        {inspectedPast.status === 'resolved' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        {inspectedPast.status}
                      </span>
                    </div>
                    <div className="text-[#94A3B8]">
                      Location: {inspectedPast.locationLabel}
                    </div>
                    {inspectedPast.primaryResponderName && (
                      <div className="text-[#22D3EE]">
                        Primary Responder: {inspectedPast.primaryResponderName}
                      </div>
                    )}
                    {inspectedPast.notes && (
                      <div className="text-[#CBD5E1]">
                        Notes: {inspectedPast.notes}
                      </div>
                    )}
                    {inspectedPast.timeline && inspectedPast.timeline.length > 0 && (
                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <div className="text-[#94A3B8] font-medium">
                          Preserved Timeline
                        </div>
                        {inspectedPast.timeline.map((tl) => (
                          <div
                            key={tl.id}
                            className="flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="text-[#CBD5E1]">{tl.label}</span>
                            <span className="font-mono text-[#94A3B8] tabular-nums shrink-0">
                              {new Date(tl.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Privacy & Accuracy Notice */}
      <div className="rounded-xl border border-white/10 bg-[#080B16]/80 px-4 py-3 flex items-start gap-2.5 text-xs text-[#94A3B8]">
        <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
        <span>
          Privacy &amp; Dispatch Transparency: Emergency information is scoped
          solely to your authorized contacts. Notifications in Local
          Demonstration Mode are simulated locally and never dispatch police or
          send external SMS without user-initiated calls.
        </span>
      </div>
    </div>
  );
};
