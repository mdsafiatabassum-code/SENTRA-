import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Edit3,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  Journey,
  SharedJourney,
  TrustedContact,
} from '../types/sentra';

interface TrustedCircleModuleProps {
  contacts: TrustedContact[];
  journeys: Journey[];
  sharedJourneys: SharedJourney[];
  isDemo: boolean;
  onSaveContact: (
    contact: Omit<TrustedContact, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteContact: (contactId: string) => Promise<void>;
  onLookupShareCode: (code: string) => Promise<SharedJourney | null>;
}

export const TrustedCircleModule: React.FC<TrustedCircleModuleProps> = ({
  contacts,
  journeys,
  sharedJourneys,
  isDemo,
  onSaveContact,
  onDeleteContact,
  onLookupShareCode,
}) => {
  const [tab, setTab] = useState<'manage' | 'contact-portal'>('manage');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notifyOnSos, setNotifyOnSos] = useState(true);
  const [notifyOnJourney, setNotifyOnJourney] = useState(true);
  const [notifyOnMissedCheckIn, setNotifyOnMissedCheckIn] = useState(true);
  const [saving, setSaving] = useState(false);

  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<SharedJourney | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setRelationship('');
    setPhone('');
    setEmail('');
    setNotifyOnSos(true);
    setNotifyOnJourney(true);
    setNotifyOnMissedCheckIn(true);
  };

  const startEdit = (c: TrustedContact) => {
    setEditingId(c.id);
    setName(c.name);
    setRelationship(c.relationship);
    setPhone(c.phone);
    setEmail(c.email || '');
    setNotifyOnSos(c.notifyOnSos);
    setNotifyOnJourney(c.notifyOnJourney);
    setNotifyOnMissedCheckIn(c.notifyOnMissedCheckIn);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !relationship.trim() || !phone.trim()) return;
    setSaving(true);
    try {
      await onSaveContact(
        {
          name: name.trim(),
          relationship: relationship.trim(),
          phone: phone.trim(),
          email: email.trim(),
          notifyOnSos,
          notifyOnJourney,
          notifyOnMissedCheckIn,
        },
        editingId || undefined
      );
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    if (!lookupCode.trim()) return;
    try {
      const res = await onLookupShareCode(lookupCode.trim());
      if (!res) {
        setLookupError(
          'No authorized shared journey found for this code (or your signed-in email is not listed in the owner consent list).'
        );
      } else {
        setLookupResult(res);
      }
    } catch {
      setLookupError(
        'Access denied or invalid share code. Consent is required to view shared journeys.'
      );
    }
  };

  const activeShared = journeys.filter((j) => j.shareCode);

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-xl bg-[#101629] border border-white/10">
          <button
            type="button"
            onClick={() => setTab('manage')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'manage'
                ? 'bg-[#8B5CF6] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            My Trusted Circle ({contacts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('contact-portal')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'contact-portal'
                ? 'bg-[#8B5CF6] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Trusted-Contact Dashboard
          </button>
        </div>
      </div>

      {tab === 'manage' ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Add / Edit Contact Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#22D3EE]" />
              {editingId ? 'Edit Trusted Contact' : 'Add Trusted Contact'}
            </h2>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Maya Lin"
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Relationship *
                </label>
                <input
                  type="text"
                  required
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder="Sister, Partner, Friend"
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 010-1234"
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Email (required for Shared Journey Dashboard access)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contact@example.com"
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="text-xs font-medium text-[#CBD5E1]">
                Notification Preferences
              </div>
              <label className="flex items-center gap-2.5 text-xs text-[#94A3B8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnSos}
                  onChange={(e) => setNotifyOnSos(e.target.checked)}
                  className="accent-[#8B5CF6]"
                />
                <span>Notify on Emergency SOS / Escalation</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs text-[#94A3B8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnJourney}
                  onChange={(e) => setNotifyOnJourney(e.target.checked)}
                  className="accent-[#8B5CF6]"
                />
                <span>Allow Shared Journey &amp; Safe Arrival updates</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs text-[#94A3B8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnMissedCheckIn}
                  onChange={(e) => setNotifyOnMissedCheckIn(e.target.checked)}
                  className="accent-[#8B5CF6]"
                />
                <span>Notify on Missed Check-ins</span>
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Update Contact'
                    : 'Add to Trusted Circle'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 rounded-xl border border-white/15 text-xs text-white cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Contact List + Active Share Codes */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#8B5CF6]" />
                Configured Contacts
              </h3>

              {contacts.length === 0 ? (
                <div className="rounded-xl bg-[#080B16] border border-white/10 p-6 text-center text-xs text-[#94A3B8]">
                  No trusted contacts added yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {contacts.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-white/10 bg-[#080B16]/80 p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="font-semibold text-sm text-white">
                          {c.name}{' '}
                          <span className="text-xs font-normal text-[#94A3B8]">
                            · {c.relationship}
                          </span>
                        </div>
                        <div className="text-xs text-[#94A3B8] font-mono">
                          {c.phone}
                          {c.email ? ` · ${c.email}` : ''}
                        </div>
                        <div className="text-[11px] text-[#22D3EE]">
                          {[
                            c.notifyOnSos && 'SOS',
                            c.notifyOnJourney && 'Journey',
                            c.notifyOnMissedCheckIn && 'Missed Check-In',
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'No alerts selected'}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          aria-label={`Edit ${c.name}`}
                          className="p-2 rounded-lg border border-white/10 text-[#CBD5E1] hover:border-[#8B5CF6] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteContact(c.id)}
                          aria-label={`Remove ${c.name}`}
                          className="p-2 rounded-lg border border-white/10 text-[#94A3B8] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Shared Journey Codes */}
            <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Your Shared Journey Codes
              </h3>
              {activeShared.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  Start a journey in Journey Guardian to generate a consent-scoped
                  share code.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeShared.slice(0, 4).map((j) => (
                    <div
                      key={j.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#080B16] border border-white/10 px-4 py-2.5 text-xs"
                    >
                      <div className="truncate">
                        <span className="font-mono text-[#22D3EE] mr-2">
                          {j.shareCode}
                        </span>
                        <span className="text-white">{j.destination}</span>
                        <span className="text-[#94A3B8] ml-2">
                          · {j.status.replace('_', ' ')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (j.shareCode) {
                            navigator.clipboard?.writeText(j.shareCode);
                            setCopiedCode(j.shareCode);
                            setTimeout(() => setCopiedCode(''), 2000);
                          }
                        }}
                        className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white cursor-pointer shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedCode === j.shareCode ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Separate Trusted-Contact Dashboard */
        <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-white">
              Trusted-Contact Shared Monitoring Portal
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Authorized contacts can view shared journeys and emergency updates
              only when explicitly granted access by the journey owner.
              {isDemo && ' (Includes sample shared code DEMO-842A in Demo Mode)'}
            </p>
          </div>

          <form onSubmit={handleLookup} className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
              <input
                type="text"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="Enter Share Code (e.g., DEMO-842A)"
                className="w-full rounded-xl bg-[#080B16] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white font-mono"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
            >
              View Shared Update
            </button>
          </form>

          {lookupError && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              {lookupError}
            </div>
          )}

          {lookupResult && (
            <div className="rounded-xl border border-[#22D3EE]/40 bg-[#080B16] p-5 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-[#22D3EE]">
                    Code: {lookupResult.shareCode}{' '}
                    {lookupResult.isSimulated ? '· Simulated Demo' : ''}
                  </div>
                  <h3 className="text-base font-bold text-white mt-0.5">
                    {lookupResult.ownerName} → {lookupResult.destination}
                  </h3>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    lookupResult.emergencyActive
                      ? 'text-red-400'
                      : lookupResult.status === 'arrived_safely'
                        ? 'text-[#22C55E]'
                        : 'text-[#22D3EE]'
                  }`}
                >
                  {lookupResult.emergencyActive ? (
                    <ShieldAlert className="w-4 h-4" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  {lookupResult.status.replace('_', ' ')}
                </span>
              </div>
              <div className="grid sm:grid-cols-3 gap-3 text-xs text-[#94A3B8]">
                <div>Mode: {lookupResult.travelMode}</div>
                <div>
                  Last Location:{' '}
                  {lookupResult.lastLocationLabel || 'Not shared'}
                </div>
                <div>
                  Last Check-In:{' '}
                  {lookupResult.lastCheckInLabel || 'No check-ins yet'}
                </div>
              </div>
            </div>
          )}

          {/* Authorized Shared Journeys Feed */}
          <div className="space-y-3 pt-2 border-t border-white/10">
            <h3 className="text-sm font-semibold text-white">
              Journeys Shared With Your Account
            </h3>
            {sharedJourneys.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                No active journeys are currently shared with your email.
              </p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {sharedJourneys.map((sj) => (
                  <div
                    key={sj.shareCode}
                    className="rounded-xl border border-white/10 bg-[#080B16]/80 p-4 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[#22D3EE]">
                        {sj.shareCode}
                      </span>
                      <span className="text-white font-medium">
                        {sj.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-white">
                      {sj.ownerName} → {sj.destination}
                    </div>
                    <div className="text-[#94A3B8]">
                      {sj.lastCheckInLabel || 'Monitoring active'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
