import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileText,
  MapPin,
  MessageSquare,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { HoldSosButton } from './EmergencyControls';
import type {
  AppView,
  EmergencyEvent,
  IncidentReport,
  Journey,
  SafetyCheckIn,
  TrustedContact,
} from '../types/sentra';

interface OverviewDashboardProps {
  userName: string;
  activeJourney: Journey | null;
  activeEmergency: EmergencyEvent | null;
  contacts: TrustedContact[];
  incidents: IncidentReport[];
  checkins: SafetyCheckIn[];
  discreetMode: boolean;
  locationLabel: string;
  onNavigate: (view: AppView) => void;
  onTriggerSos: (isDiscreet: boolean) => void;
  onOpenEmergencyModal: () => void;
  onQuickCheckIn: (journey: Journey) => Promise<void>;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  activeJourney,
  activeEmergency,
  contacts,
  incidents,
  checkins,
  discreetMode,
  locationLabel,
  onNavigate,
  onTriggerSos,
  onOpenEmergencyModal,
  onQuickCheckIn,
}) => {
  const statusState = activeEmergency
    ? {
        label: 'Emergency Escalation Active',
        color: 'text-red-400',
        border: 'border-red-500/40',
        bg: 'bg-red-500/10',
        icon: <ShieldAlert className="w-5 h-5 text-red-400" />,
      }
    : activeJourney
      ? {
          label:
            activeJourney.detectedEventType !== 'none'
              ? 'Journey Attention Needed'
              : 'Journey Monitoring Active',
          color:
            activeJourney.detectedEventType !== 'none'
              ? 'text-amber-300'
              : 'text-[#22D3EE]',
          border:
            activeJourney.detectedEventType !== 'none'
              ? 'border-amber-500/40'
              : 'border-[#22D3EE]/35',
          bg: 'bg-[#101629]',
          icon: <Navigation className="w-5 h-5 text-[#22D3EE]" />,
        }
      : {
          label: 'Safety Status: Nominal',
          color: 'text-[#22C55E]',
          border: 'border-white/10',
          bg: 'bg-[#101629]',
          icon: <ShieldCheck className="w-5 h-5 text-[#22C55E]" />,
        };

  return (
    <div className="space-y-6">
      {/* Top Status & Prominent Emergency Control Grid */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div
          className={`lg:col-span-7 rounded-2xl border ${statusState.border} ${statusState.bg} p-6 flex flex-col justify-between space-y-5`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className={`flex items-center gap-2 text-sm font-semibold ${statusState.color}`}>
                {statusState.icon}
                <span>{statusState.label}</span>
              </div>
              <p className="text-xs text-[#94A3B8] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#8B5CF6]" />
                {locationLabel}
              </p>
            </div>

            {activeEmergency && (
              <button
                type="button"
                onClick={onOpenEmergencyModal}
                className="px-3.5 py-2 rounded-xl bg-[#EF4444] hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
              >
                Open Active Escalation
              </button>
            )}
          </div>

          {/* Primary Action Shortcuts */}
          <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => onNavigate('companion')}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/10 hover:bg-[#8B5CF6]/20 p-4 text-left transition-colors cursor-pointer"
            >
              <div>
                <div className="text-sm font-semibold text-white flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#8B5CF6]" />
                  Ask SENTRA AI
                </div>
                <div className="text-xs text-[#CBD5E1] mt-1">
                  Describe an uneasy situation discreetly
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#8B5CF6] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('safe-exit')}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080B16]/75 hover:border-[#22D3EE] p-4 text-left transition-colors cursor-pointer"
            >
              <div>
                <div className="text-sm font-semibold text-white flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#22D3EE]" />
                  Safe Exit Places
                </div>
                <div className="text-xs text-[#94A3B8] mt-1">
                  Hospitals, police &amp; 24h pharmacies
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#22D3EE] shrink-0" />
            </button>
          </div>
        </div>

        {/* Emergency Access Panel */}
        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#101629] p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-white">
              Quick Emergency Access
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Press-and-hold includes confirmation &amp; cancel protection.
            </p>
          </div>
          <HoldSosButton
            onActivate={onTriggerSos}
            discreetMode={discreetMode}
          />
        </div>
      </div>

      {/* Journey Monitoring + Trusted Contacts + Recent Activity */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Journey Card */}
        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Navigation className="w-4 h-4 text-[#22D3EE]" />
              Journey Guardian
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('journey')}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              Open Module
            </button>
          </div>

          {activeJourney ? (
            <div className="rounded-xl bg-[#080B16]/85 border border-white/10 p-4 space-y-3">
              <div className="text-xs font-mono text-[#22D3EE]">
                {activeJourney.isSimulated ? 'Simulated Demo' : 'Live'} ·{' '}
                {activeJourney.travelMode}
              </div>
              <div className="text-sm font-semibold text-white">
                To: {activeJourney.destination}
              </div>
              <div className="text-xs text-[#94A3B8]">
                {activeJourney.lastCheckInLabel || 'Monitoring active'}
              </div>
              <button
                type="button"
                onClick={() => onQuickCheckIn(activeJourney)}
                className="w-full py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm I&apos;m Safe Check-In
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-[#080B16]/70 border border-white/10 p-5 space-y-3">
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                No active trip right now. Start a monitored walk, cab, or
                transit journey with scheduled check-ins.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('journey')}
                className="px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
              >
                Start Journey
              </button>
            </div>
          )}
        </div>

        {/* Trusted Circle Card */}
        <div className="lg:col-span-3 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#8B5CF6]" />
              Trusted Circle
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('trusted-circle')}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>

          {contacts.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              Add trusted contacts for SOS and journey check-ins.
            </p>
          ) : (
            <div className="space-y-2.5">
              {contacts.slice(0, 3).map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-[#080B16]/80 border border-white/10 px-3.5 py-2.5"
                >
                  <div className="text-xs font-semibold text-white">
                    {c.name}
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    {c.relationship}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Safety Activity & Incidents */}
        <div className="lg:col-span-4 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#22D3EE]" />
              Recent Safety Activity
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>

          {checkins.length === 0 && incidents.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No activity recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {checkins.slice(0, 3).map((chk) => (
                <div
                  key={chk.id}
                  className="flex items-start gap-2.5 text-xs rounded-xl bg-[#080B16]/75 border border-white/10 p-3"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-[#F8FAFC] leading-snug">
                      {chk.summary}
                    </div>
                    <div className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                      {chk.createdAt
                        ? new Date(chk.createdAt).toLocaleString()
                        : 'Recent'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
