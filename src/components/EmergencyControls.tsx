import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  EyeOff,
  MapPin,
  Phone,
  Radio,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import type {
  EmergencyEvent,
  EmergencyTriggerType,
  TrustedContact,
} from '../types/sentra';

interface HoldSosButtonProps {
  onActivate: (isDiscreet: boolean) => void;
  compact?: boolean;
  discreetMode?: boolean;
}

export const HoldSosButton: React.FC<HoldSosButtonProps> = ({
  onActivate,
  compact = false,
  discreetMode = false,
}) => {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const HOLD_DURATION_MS = 1400;

  const stopHold = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  };

  const startHold = () => {
    if (timerRef.current) return;
    setHolding(true);
    startRef.current = Date.now();
    timerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        stopHold();
        onActivate(discreetMode);
      }
    }, 30);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onPointerDown={startHold}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              startHold();
            }
          }}
          onKeyUp={stopHold}
          className={`relative overflow-hidden px-4 py-2 rounded-xl text-xs font-semibold transition-colors select-none cursor-pointer whitespace-nowrap shrink-0 ${
            discreetMode
              ? 'bg-[#101629] border border-white/15 text-[#CBD5E1] hover:border-white/30'
              : 'bg-[#EF4444] hover:bg-red-500 text-white'
          }`}
          aria-label="Press and hold for emergency escalation"
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 bg-white/25 transition-none"
            style={{ width: `${progress}%` }}
          />
          <span className="relative z-10 inline-flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            {holding
              ? 'Hold to confirm...'
              : discreetMode
                ? 'Hold · Subtle Check'
                : 'Hold for SOS'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onActivate(true)}
          title="Discreet silent escalation"
          className="px-3 py-2 rounded-xl border border-white/15 bg-[#101629] hover:border-[#8B5CF6] text-xs font-medium text-[#CBD5E1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <EyeOff className="w-3.5 h-3.5 inline mr-1.5" />
          Discreet
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onPointerDown={startHold}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            startHold();
          }
        }}
        onKeyUp={stopHold}
        className={`relative w-full overflow-hidden rounded-2xl p-5 border transition-colors select-none cursor-pointer text-left ${
          discreetMode
            ? 'bg-[#080B16] border-white/15 text-[#CBD5E1]'
            : 'bg-gradient-to-br from-[#EF4444]/25 to-[#EF4444]/10 border-[#EF4444]/50 hover:border-[#EF4444] text-white'
        }`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 bg-[#EF4444]/35 transition-none"
          style={{ width: `${progress}%` }}
        />
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-display text-base font-bold">
              <AlertOctagon className="w-5 h-5 text-[#EF4444]" />
              <span>
                {holding
                  ? 'Keep holding to confirm SOS...'
                  : discreetMode
                    ? 'Hold · Silent Assistance Signal'
                    : 'Press & Hold for Emergency SOS'}
              </span>
            </div>
            <p className="text-xs text-[#CBD5E1]">
              Hold for 1.4 seconds to enter confirmation &amp; cancellation
              workflow. Nothing is sent automatically without confirmation.
            </p>
          </div>
          <div className="font-mono text-xs tabular-nums text-white/90 shrink-0">
            {holding ? `${Math.round(progress)}%` : 'HOLD'}
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onActivate(true)}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-white/15 bg-[#080B16]/80 hover:border-[#8B5CF6] text-xs font-medium text-[#CBD5E1] transition-colors cursor-pointer"
      >
        <EyeOff className="w-4 h-4 text-[#8B5CF6]" />
        Discreet Silent Escalation (Low-Visibility Screen)
      </button>
    </div>
  );
};

interface EmergencyWorkflowModalProps {
  activeEmergency: EmergencyEvent | null;
  contacts: TrustedContact[];
  currentLocationLabel: string;
  isDemo: boolean;
  onConfirmEscalate: (notes: string) => Promise<void>;
  onNotifyContacts: (emergencyId: string) => Promise<void>;
  onResolve: (emergencyId: string, notes: string) => Promise<void>;
  onCancel: (emergencyId: string) => Promise<void>;
  onOpenSafeExit: () => void;
  onOpenRescueRelay?: () => void;
  onCloseModal: () => void;
}

export const EmergencyWorkflowModal: React.FC<EmergencyWorkflowModalProps> = ({
  activeEmergency,
  contacts,
  currentLocationLabel,
  isDemo,
  onConfirmEscalate,
  onNotifyContacts,
  onResolve,
  onCancel,
  onOpenSafeExit,
  onOpenRescueRelay,
  onCloseModal,
}) => {
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  if (!activeEmergency) return null;

  const isConfirming = activeEmergency.status === 'confirming';
  const isNotified = activeEmergency.status === 'contacts_notified';
  const sosContacts = contacts.filter((c) => c.notifyOnSos);

  const triggerLabels: Record<EmergencyTriggerType, string> = {
    manual_sos: 'Manual SOS Hold',
    discreet_sos: 'Discreet Silent Trigger',
    ai_escalation: 'SENTRA AI Escalation',
    missed_checkin: 'Missed Safety Check-In',
    journey_event: 'Suspicious Journey Event',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Smart Emergency Escalation Workflow"
    >
      <div className="max-w-xl w-full rounded-2xl border border-white/15 bg-[#101629] p-6 sm:p-7 space-y-6 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-red-400">
              <ShieldAlert className="w-4 h-4" />
              <span>
                Smart Emergency Escalation ·{' '}
                {activeEmergency.isDiscreet
                  ? 'Discreet Mode'
                  : 'Standard Alert'}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              {isConfirming
                ? 'Do you need emergency assistance?'
                : isNotified
                  ? 'Trusted Circle Notified · Escalation Active'
                  : 'Emergency Escalation Active'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onCloseModal}
            aria-label="Minimize escalation panel"
            className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Status Bar */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-[#080B16] border border-white/10">
            <div className="text-[#94A3B8]">Step 1 · Trigger</div>
            <div className="font-medium text-white mt-0.5 truncate">
              {triggerLabels[activeEmergency.triggerType]}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#080B16] border border-white/10">
            <div className="text-[#94A3B8]">Step 2 · Confirmation</div>
            <div className="font-medium text-white mt-0.5">
              {isConfirming ? 'Awaiting Input' : 'Confirmed'}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#080B16] border border-white/10">
            <div className="text-[#94A3B8]">Step 3 · Circle</div>
            <div className="font-medium text-white mt-0.5 tabular-nums">
              {activeEmergency.notifiedCount} notified
            </div>
          </div>
        </div>

        {/* Metadata */}
        <div className="rounded-xl bg-[#080B16]/80 border border-white/10 p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#94A3B8]">Timestamp</span>
            <span className="font-mono text-white tabular-nums">
              {activeEmergency.createdAt
                ? new Date(activeEmergency.createdAt).toLocaleString()
                : new Date().toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#94A3B8]">Available Location</span>
            <span className="text-white text-right flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#22D3EE]" />
              {activeEmergency.locationLabel || currentLocationLabel}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#94A3B8]">Emergency Services</span>
            <span className="text-amber-300 text-right">
              Not auto-dispatched · User-initiated only
            </span>
          </div>
        </div>

        {/* Step 2: Confirm or Cancel */}
        {isConfirming ? (
          <div className="space-y-4">
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              Confirming will create an emergency incident record and prepare
              trusted-contact notifications. Cancel if this was triggered
              accidentally or you are safe.
            </p>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Optional context for trusted contacts (e.g., cab color, street corner)..."
              className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onConfirmEscalate(notes);
                  setBusy(false);
                }}
                className="py-3 px-4 rounded-xl bg-[#EF4444] hover:bg-red-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Activating...' : 'Yes, I Need Assistance'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onCancel(activeEmergency.id);
                  setBusy(false);
                }}
                className="py-3 px-4 rounded-xl border border-white/15 bg-[#080B16] hover:border-white/30 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                I Am Safe · Cancel Alert
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Step 4: Trusted Contact Notification Workflow */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#22D3EE]" />
                  Trusted Circle Notification Status
                </h3>
                {isDemo && (
                  <span className="text-[11px] font-mono text-[#22D3EE]">
                    Demo Simulation · No real SMS sent
                  </span>
                )}
              </div>

              {sosContacts.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#080B16] p-3 text-xs text-[#94A3B8]">
                  No SOS contacts configured yet. Add contacts in Trusted Circle
                  or call local emergency services directly.
                </div>
              ) : (
                <div className="space-y-2">
                  {sosContacts.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080B16] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-medium text-white">{c.name}</div>
                        <div className="text-[#94A3B8]">
                          {c.relationship} · {c.phone}
                        </div>
                      </div>
                      <span
                        className={`font-mono text-[11px] ${
                          isNotified ? 'text-[#22C55E]' : 'text-amber-300'
                        }`}
                      >
                        {isNotified
                          ? isDemo
                            ? 'Simulated Alert Logged'
                            : 'Ready / Alert Queued'
                          : 'Pending Send'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action Grid */}
            <div className="grid sm:grid-cols-2 gap-3">
              {!isNotified && sosContacts.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onNotifyContacts(activeEmergency.id);
                    setBusy(false);
                  }}
                  className="py-2.5 px-4 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Notify {sosContacts.length} Trusted Contact
                  {sosContacts.length > 1 ? 's' : ''}
                </button>
              )}

              <a
                href="tel:911"
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#EF4444] hover:bg-red-500 text-white text-xs font-semibold transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
                Call Local Emergency (911)
              </a>

              <button
                type="button"
                onClick={() => {
                  onCloseModal();
                  onOpenSafeExit();
                }}
                className="py-2.5 px-4 rounded-xl border border-[#22D3EE]/35 bg-[#22D3EE]/10 hover:bg-[#22D3EE]/20 text-[#22D3EE] text-xs font-semibold transition-colors cursor-pointer"
              >
                Open Safe Exit Destinations
              </button>

              {onOpenRescueRelay && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseModal();
                    onOpenRescueRelay();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5 text-[#22D3EE]" />
                  Open Rescue Relay
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onResolve(activeEmergency.id, notes);
                  setBusy(false);
                }}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 hover:bg-[#22C55E]/20 text-[#22C55E] text-xs font-semibold transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Mark Safe &amp; Resolve
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
