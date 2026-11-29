import React, { useState } from 'react';
import { Check, Download, RotateCcw, Shield, User } from 'lucide-react';
import type { PreferredCommMethod, UserProfile } from '../types/sentra';

interface ProfileSettingsModuleProps {
  profile: UserProfile;
  isDemo: boolean;
  onSaveProfile: (
    updates: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onResetDemo?: () => void;
  onExportAllData: () => void;
  onSignOut: () => void;
}

export const ProfileSettingsModule: React.FC<ProfileSettingsModuleProps> = ({
  profile,
  isDemo,
  onSaveProfile,
  onResetDemo,
  onExportAllData,
  onSignOut,
}) => {
  const [fullName, setFullName] = useState(profile.fullName);
  const [email] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone || '');
  const [preferredCommMethod, setPreferredCommMethod] =
    useState<PreferredCommMethod>(profile.preferredCommMethod);
  const [homeLabel, setHomeLabel] = useState(profile.homeLabel || '');
  const [workLabel, setWorkLabel] = useState(profile.workLabel || '');
  const [locationSharingEnabled, setLocationSharingEnabled] = useState(
    profile.locationSharingEnabled
  );
  const [discreetModeEnabled, setDiscreetModeEnabled] = useState(
    profile.discreetModeEnabled
  );
  const [autoCheckInIntervalMins, setAutoCheckInIntervalMins] = useState(
    profile.autoCheckInIntervalMins
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveProfile({
        fullName: fullName.trim(),
        email,
        phone: phone.trim(),
        preferredCommMethod,
        homeLabel: homeLabel.trim(),
        workLabel: workLabel.trim(),
        locationSharingEnabled,
        discreetModeEnabled,
        autoCheckInIntervalMins,
        onboardingComplete: true,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <User className="w-5 h-5 text-[#8B5CF6]" />
            Profile &amp; Safety Preferences
          </h2>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs text-[#22C55E]">
              <Check className="w-3.5 h-3.5" />
              Saved
            </span>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD5E1]">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD5E1]">
              Email
            </label>
            <input
              type="email"
              disabled
              value={email}
              className="w-full rounded-xl bg-[#080B16]/50 border border-white/10 px-3.5 py-2.5 text-sm text-[#94A3B8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD5E1]">
              Phone
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD5E1]">
              Preferred Emergency Method
            </label>
            <select
              value={preferredCommMethod}
              onChange={(e) =>
                setPreferredCommMethod(e.target.value as PreferredCommMethod)
              }
              className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            >
              <option value="silent_sms_app">Silent SMS + In-App Alert</option>
              <option value="call_location">Phone Call + Location Link</option>
              <option value="circle_escalation">
                Trusted Circle Escalation
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD5E1]">
              Home Area Label
            </label>
            <input
              type="text"
              value={homeLabel}
              onChange={(e) => setHomeLabel(e.target.value)}
              className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD5E1]">
              Workplace Label
            </label>
            <input
              type="text"
              value={workLabel}
              onChange={(e) => setWorkLabel(e.target.value)}
              className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        <div className="space-y-3 pt-3 border-t border-white/10">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={locationSharingEnabled}
              onChange={(e) => setLocationSharingEnabled(e.target.checked)}
              className="mt-1 accent-[#8B5CF6]"
            />
            <span className="text-xs text-[#CBD5E1]">
              Consent to browser location requests during active journeys and
              Safe Exit lookups.
            </span>
          </label>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={discreetModeEnabled}
              onChange={(e) => setDiscreetModeEnabled(e.target.checked)}
              className="mt-1 accent-[#8B5CF6]"
            />
            <span className="text-xs text-[#CBD5E1]">
              Default to Discreet Low-Visibility Emergency Controls.
            </span>
          </label>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#94A3B8]">
              Default Check-in Cadence:
            </span>
            <select
              value={autoCheckInIntervalMins}
              onChange={(e) =>
                setAutoCheckInIntervalMins(Number(e.target.value))
              }
              className="rounded-lg bg-[#080B16] border border-white/10 px-3 py-1.5 text-xs text-white"
            >
              <option value={5}>5 min</option>
              <option value={10}>10 min</option>
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      {/* Privacy & Data Control Panel */}
      <div className="lg:col-span-5 space-y-5">
        <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Shield className="w-4 h-4 text-[#22D3EE]" />
            <span>Account &amp; Data Controls</span>
          </div>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            {isDemo
              ? 'You are currently using SENTRA in Local Demonstration Mode. Sample data is saved in your browser.'
              : 'Your account data is protected by Firebase Authentication and strict Firestore security rules.'}
          </p>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onExportAllData}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-white/15 hover:border-[#22D3EE] text-xs font-medium text-white cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#22D3EE]" />
              Export All Personal Records (JSON)
            </button>

            {isDemo && onResetDemo && (
              <button
                type="button"
                onClick={onResetDemo}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-white/15 hover:border-amber-400 text-xs font-medium text-amber-200 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Local Demonstration Data
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="w-full py-2.5 px-4 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs font-semibold text-red-300 cursor-pointer"
            >
              {isDemo ? 'Exit Demonstration Mode' : 'Sign Out'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
