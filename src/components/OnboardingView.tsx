import React, { useState } from 'react';
import { Check, Plus, Shield, Trash2 } from 'lucide-react';
import type { PreferredCommMethod, UserProfile } from '../types/sentra';

interface OnboardingContactDraft {
  name: string;
  relationship: string;
  phone: string;
  email: string;
}

interface OnboardingViewProps {
  initialName: string;
  initialEmail: string;
  isDemo: boolean;
  onComplete: (
    profile: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>,
    contacts: OnboardingContactDraft[]
  ) => Promise<void>;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  initialName,
  initialEmail,
  isDemo,
  onComplete,
}) => {
  const [fullName, setFullName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState('');
  const [preferredCommMethod, setPreferredCommMethod] =
    useState<PreferredCommMethod>('silent_sms_app');
  const [homeLabel, setHomeLabel] = useState('');
  const [workLabel, setWorkLabel] = useState('');
  const [locationSharingEnabled, setLocationSharingEnabled] = useState(true);
  const [discreetModeEnabled, setDiscreetModeEnabled] = useState(false);
  const [autoCheckInIntervalMins, setAutoCheckInIntervalMins] = useState(15);

  const [contacts, setContacts] = useState<OnboardingContactDraft[]>([
    { name: '', relationship: 'Family / Friend', phone: '', email: '' },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const addContactSlot = () => {
    if (contacts.length >= 5) return;
    setContacts([
      ...contacts,
      { name: '', relationship: 'Friend', phone: '', email: '' },
    ]);
  };

  const removeContactSlot = (idx: number) => {
    setContacts(contacts.filter((_, i) => i !== idx));
  };

  const updateContact = (
    idx: number,
    field: keyof OnboardingContactDraft,
    value: string
  ) => {
    setContacts(
      contacts.map((c, i) => (i === idx ? { ...c, [field]: value } : c))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    const validContacts = contacts.filter(
      (c) => c.name.trim() && c.phone.trim()
    );

    setSaving(true);
    try {
      await onComplete(
        {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          preferredCommMethod,
          homeLabel: homeLabel.trim(),
          workLabel: workLabel.trim(),
          locationSharingEnabled,
          discreetModeEnabled,
          autoCheckInIntervalMins,
          onboardingComplete: true,
        },
        validContacts
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to save onboarding profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B16] text-[#F8FAFC] py-12 px-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#22D3EE]" />
            <span className="font-display text-lg font-bold text-white">
              SENTRA Setup
            </span>
          </div>
          {isDemo && (
            <span className="text-xs font-mono text-[#22D3EE]">
              Local Demonstration Mode
            </span>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-white/10 bg-[#101629] p-8 space-y-8"
        >
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-white">
              Configure your personal safety preferences
            </h1>
            <p className="text-sm text-[#94A3B8]">
              We only request details needed for emergency coordination and
              optional journey check-ins. Everything can be edited later.
            </p>
          </div>

          {/* Core Identity */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Phone Number (optional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Preferred Emergency Communication
              </label>
              <select
                value={preferredCommMethod}
                onChange={(e) =>
                  setPreferredCommMethod(e.target.value as PreferredCommMethod)
                }
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              >
                <option value="silent_sms_app">
                  Silent SMS + In-App Alert
                </option>
                <option value="call_location">
                  Phone Call + Location Link
                </option>
                <option value="circle_escalation">
                  Trusted Circle Escalation
                </option>
              </select>
            </div>
          </div>

          {/* Optional Safe Locations */}
          <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-white/10">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Home Area Label (optional)
              </label>
              <input
                type="text"
                value={homeLabel}
                onChange={(e) => setHomeLabel(e.target.value)}
                placeholder="Neighborhood or street label"
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Workplace / Campus Label (optional)
              </label>
              <input
                type="text"
                value={workLabel}
                onChange={(e) => setWorkLabel(e.target.value)}
                placeholder="Hospital, studio, or office label"
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
          </div>

          {/* Emergency Contacts */}
          <div className="space-y-3 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Trusted Emergency Contacts
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  People you trust to receive journey updates or emergency
                  alerts.
                </p>
              </div>
              <button
                type="button"
                onClick={addContactSlot}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 hover:border-[#8B5CF6] text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Contact
              </button>
            </div>

            <div className="space-y-3">
              {contacts.map((contact, idx) => (
                <div
                  key={idx}
                  className="grid sm:grid-cols-12 gap-2.5 p-3 rounded-xl bg-[#080B16]/70 border border-white/10"
                >
                  <input
                    type="text"
                    value={contact.name}
                    onChange={(e) => updateContact(idx, 'name', e.target.value)}
                    placeholder="Contact name"
                    className="sm:col-span-3 rounded-lg bg-[#101629] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-[#64748B]"
                  />
                  <input
                    type="text"
                    value={contact.relationship}
                    onChange={(e) =>
                      updateContact(idx, 'relationship', e.target.value)
                    }
                    placeholder="Relationship"
                    className="sm:col-span-3 rounded-lg bg-[#101629] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-[#64748B]"
                  />
                  <input
                    type="tel"
                    value={contact.phone}
                    onChange={(e) =>
                      updateContact(idx, 'phone', e.target.value)
                    }
                    placeholder="Phone"
                    className="sm:col-span-3 rounded-lg bg-[#101629] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-[#64748B]"
                  />
                  <div className="sm:col-span-3 flex items-center gap-1.5">
                    <input
                      type="email"
                      value={contact.email}
                      onChange={(e) =>
                        updateContact(idx, 'email', e.target.value)
                      }
                      placeholder="Email (optional)"
                      className="w-full rounded-lg bg-[#101629] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-[#64748B]"
                    />
                    {contacts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeContactSlot(idx)}
                        aria-label="Remove contact"
                        className="p-2 text-[#94A3B8] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Privacy & Location Consent */}
          <div className="space-y-3 pt-4 border-t border-white/10">
            <h2 className="text-sm font-semibold text-white">
              Privacy &amp; Location Preferences
            </h2>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={locationSharingEnabled}
                onChange={(e) => setLocationSharingEnabled(e.target.checked)}
                className="mt-1 accent-[#8B5CF6]"
              />
              <span className="text-xs text-[#CBD5E1] leading-relaxed">
                Allow SENTRA to request browser location only during active
                journeys, Safe Exit searches, or emergency confirmation.
              </span>
            </label>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={discreetModeEnabled}
                onChange={(e) => setDiscreetModeEnabled(e.target.checked)}
                className="mt-1 accent-[#8B5CF6]"
              />
              <span className="text-xs text-[#CBD5E1] leading-relaxed">
                Enable Discreet Interface Option (subtle dimmed emergency bar
                and silent escalation default).
              </span>
            </label>
            <div className="flex items-center gap-3 pt-1">
              <span className="text-xs text-[#94A3B8]">
                Default Check-in Interval:
              </span>
              <select
                value={autoCheckInIntervalMins}
                onChange={(e) =>
                  setAutoCheckInIntervalMins(Number(e.target.value))
                }
                className="rounded-lg bg-[#080B16] border border-white/10 px-3 py-1.5 text-xs text-white"
              >
                <option value={5}>Every 5 minutes</option>
                <option value={10}>Every 10 minutes</option>
                <option value={15}>Every 15 minutes</option>
                <option value={30}>Every 30 minutes</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Saving Preferences...' : 'Complete Setup & Open SENTRA'}
          </button>
        </form>
      </div>
    </div>
  );
};
