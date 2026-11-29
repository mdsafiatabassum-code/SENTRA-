import React, { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Compass,
  EyeOff,
  FileText,
  Lock,
  MapPin,
  MessageSquare,
  Shield,
  Users,
  CheckCircle2,
} from 'lucide-react';

interface LandingPageProps {
  onEnterApp: () => void;
  onEnterDemo: () => void;
}

type RadarMode = 'discreet' | 'context' | 'journey' | 'circle';

const RADAR_MODES: Record<
  RadarMode,
  {
    label: string;
    title: string;
    summary: string;
    signal: string;
    action: string;
  }
> = {
  discreet: {
    label: 'Discreet Signal',
    title: 'Silent, low-visibility activation',
    summary:
      'Trigger emergency escalation or send a status check without drawing attention on screen or playing loud alarms.',
    signal: 'Press-and-hold or single discreet gesture',
    action: 'Notifies trusted circle with last verified location',
  },
  context: {
    label: 'Context Analysis',
    title: 'Natural-language situational clarity',
    summary:
      'Describe an uncomfortable cab ride, someone trailing behind, or uncertainty—receive calm, practical options in seconds.',
    signal: 'Context-aware AI guidance',
    action: 'Surfaces immediate exits, sharing, and escalation',
  },
  journey: {
    label: 'Journey Watch',
    title: 'Proactive check-ins and deviation checks',
    summary:
      'Set your destination and check-in cadence. SENTRA monitors for missed check-ins, delays, and unexpected stops.',
    signal: 'Scheduled check-in & route verification',
    action: 'Confirms safety before notifying contacts',
  },
  circle: {
    label: 'Circle Alert',
    title: 'Consent-based trusted coordination',
    summary:
      'Authorized contacts view only the journey or emergency updates you explicitly share—never continuous background tracking.',
    signal: 'Share code & verified contact access',
    action: 'Live arrival confirmation and escalation log',
  },
};

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterApp,
  onEnterDemo,
}) => {
  const [activeMode, setActiveMode] = useState<RadarMode>('context');
  const [contactEmail, setContactEmail] = useState('');
  const [contactNote, setContactNote] = useState('');
  const [contactSent, setContactSent] = useState(false);
  const [contactError, setContactError] = useState('');

  const modeInfo = RADAR_MODES[activeMode];

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setContactError('Please enter a valid email address.');
      return;
    }
    if (contactNote.trim().length < 5) {
      setContactError('Please share a brief message or question.');
      return;
    }
    setContactSent(true);
    setContactEmail('');
    setContactNote('');
  };

  return (
    <div className="min-h-screen bg-[#080B16] text-[#F8FAFC] flex flex-col">
      {/* Subtle atmospheric backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/4 w-[640px] h-[640px] rounded-full bg-[#8B5CF6]/10 blur-[140px]" />
        <div className="absolute top-1/3 -right-32 w-[520px] h-[520px] rounded-full bg-[#22D3EE]/8 blur-[130px]" />
      </div>

      {/* Top Bar Contract: Brand wordmark — 4 concise links — 1 primary action */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#080B16]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SENTRA
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]">
            <a
              href="#problem"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              The Problem
            </a>
            <a
              href="#how-it-works"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#features"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#privacy"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Privacy
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onEnterApp}
              className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Enter SENTRA
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10 flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div className="grid lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-7">
              <p className="text-sm font-medium text-[#22D3EE] tracking-wide">
                SENTRA · Beyond SOS. Beyond Safety.
              </p>

              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4.1vw, 3.75rem)',
                  textWrap: 'balance',
                }}
              >
                What if getting help didn&apos;t require you to ask for it?
              </h1>

              <p className="text-base sm:text-lg text-[#94A3B8] leading-relaxed max-w-xl">
                An intelligent personal safety companion that helps you
                communicate danger, understand situations and connect with
                assistance when it matters most.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={onEnterApp}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Enter SENTRA
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-white/15 bg-[#101629]/80 hover:border-white/30 text-[#F8FAFC] font-medium text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  Explore How It Works
                </a>
                <button
                  type="button"
                  onClick={onEnterDemo}
                  className="text-sm font-medium text-[#22D3EE] hover:text-cyan-300 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Try Interactive Demo
                </button>
              </div>

              <div className="pt-4 border-t border-white/10 grid grid-cols-3 gap-6 max-w-lg">
                <div>
                  <div className="text-sm font-semibold text-white">
                    Discreet First
                  </div>
                  <div className="text-xs text-[#94A3B8] mt-1">
                    Silent escalation without loud alarms
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">
                    Context-Aware
                  </div>
                  <div className="text-xs text-[#94A3B8] mt-1">
                    Calm guidance for ambiguous moments
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">
                    Consent-Scoped
                  </div>
                  <div className="text-xs text-[#94A3B8] mt-1">
                    Share journeys only when you choose
                  </div>
                </div>
              </div>
            </div>

            {/* Animated Abstract Protection Interface */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="relative flex-1 min-h-[440px] rounded-2xl border border-white/10 bg-[#101629]/80 overflow-hidden flex flex-col justify-between p-6">
                <img
                  src="/src/assets/images/sentra_hero_shield_1795883643653.jpg"
                  alt="Abstract geometric obsidian protection field representing SENTRA safety intelligence"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-55"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#080B16] via-[#080B16]/45 to-[#080B16]/60"
                />

                {/* Top interactive mode selector */}
                <div className="relative z-10 flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#080B16]/80 border border-white/10 backdrop-blur-md self-start">
                  {(Object.keys(RADAR_MODES) as RadarMode[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveMode(key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeMode === key
                          ? 'bg-[#8B5CF6] text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {RADAR_MODES[key].label}
                    </button>
                  ))}
                </div>

                {/* Glowing Circular Safety Interface */}
                <div className="relative z-10 my-6 flex items-center justify-center">
                  <div className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
                    <svg
                      viewBox="0 0 240 240"
                      className="w-full h-full"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient
                          id="sentraRingGrad"
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="100%"
                        >
                          <stop offset="0%" stopColor="#8B5CF6" />
                          <stop offset="100%" stopColor="#22D3EE" />
                        </linearGradient>
                      </defs>
                      <circle
                        cx="120"
                        cy="120"
                        r="108"
                        fill="none"
                        stroke="rgba(139,92,246,0.22)"
                        strokeWidth="1"
                        strokeDasharray="6 6"
                      />
                      <circle
                        cx="120"
                        cy="120"
                        r="86"
                        fill="none"
                        stroke="url(#sentraRingGrad)"
                        strokeWidth="2"
                        strokeDasharray="190 90"
                        className="origin-center animate-[spin_18s_linear_infinite]"
                      />
                      <circle
                        cx="120"
                        cy="120"
                        r="62"
                        fill="rgba(16,22,41,0.75)"
                        stroke="rgba(34,211,238,0.35)"
                        strokeWidth="1.25"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                      <Shield className="w-7 h-7 text-[#22D3EE] mb-2" />
                      <div className="text-xs font-mono text-[#94A3B8]">
                        {modeInfo.label}
                      </div>
                      <div className="text-sm font-semibold text-white mt-0.5 leading-snug">
                        {modeInfo.signal}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom contextual readout */}
                <div className="relative z-10 rounded-xl bg-[#080B16]/85 border border-white/10 backdrop-blur-md p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="text-sm font-semibold text-white">
                      {modeInfo.title}
                    </h2>
                    <span className="text-xs font-mono text-[#22D3EE] whitespace-nowrap">
                      {modeInfo.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    {modeInfo.summary}
                  </p>
                  <div className="text-xs text-[#F8FAFC]/85 pt-1">
                    Response: {modeInfo.action}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section A: The Problem */}
        <section
          id="problem"
          className="border-t border-white/10 bg-[#101629]/45 py-20"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="grid lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-medium text-[#8B5CF6]">
                  The Problem
                </p>
                <h2
                  className="font-display text-3xl font-bold text-white tracking-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Conventional panic buttons assume you can openly ask for help.
                </h2>
                <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
                  Real vulnerability rarely begins as a clear movie-scene
                  emergency. It often starts in the gray zone—a rideshare detour
                  late at night, footsteps matching your pace, or a situation
                  where speaking aloud or triggering a siren feels unsafe.
                </p>
              </div>

              <div className="lg:col-span-7 grid sm:grid-cols-2 gap-6">
                <div className="rounded-xl border border-white/10 bg-[#080B16]/75 p-6 space-y-2.5">
                  <EyeOff className="w-5 h-5 text-[#22D3EE]" />
                  <h3 className="text-base font-semibold text-white">
                    Voice calls aren&apos;t always possible
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    Calling someone aloud in a confined cab or crowded transit
                    car can escalate tension when discretion matters most.
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#080B16]/75 p-6 space-y-2.5">
                  <BellRing className="w-5 h-5 text-[#8B5CF6]" />
                  <h3 className="text-base font-semibold text-white">
                    Binary SOS creates hesitation
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    People hesitate to press an irreversible alarm when they are
                    unsure—losing precious minutes before sharing context.
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#080B16]/75 p-6 space-y-2.5">
                  <Compass className="w-5 h-5 text-[#22D3EE]" />
                  <h3 className="text-base font-semibold text-white">
                    Maps show routes, not safe exits
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    Standard navigation optimizes for distance, not well-lit
                    open pharmacies, hospitals, or staffed transit hubs nearby.
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#080B16]/75 p-6 space-y-2.5">
                  <FileText className="w-5 h-5 text-[#8B5CF6]" />
                  <h3 className="text-base font-semibold text-white">
                    Critical details fade quickly
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    After an unsettling encounter, timelines, location names,
                    and supporting notes are scattered across texts and memory.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section B: How SENTRA Works */}
        <section id="how-it-works" className="py-20 border-t border-white/10">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-medium text-[#22D3EE]">
                How SENTRA Works
              </p>
              <h2 className="font-display text-3xl font-bold text-white tracking-tight">
                Four coordinated layers built for stressful moments.
              </h2>
            </div>

            <div className="grid md:grid-cols-4 gap-6">
              {[
                {
                  step: '01. Communicate',
                  desc: 'Describe what is happening in natural language or tap a discreet quick-action—no rigid forms required under pressure.',
                },
                {
                  step: '02. Understand',
                  desc: 'SENTRA AI evaluates your stated context, checks whether you feel in immediate danger, and offers grounded practical steps.',
                },
                {
                  step: '03. Respond',
                  desc: 'Route directly to Safe Exit venues, share your active journey with trusted contacts, or confirm emergency escalation.',
                },
                {
                  step: '04. Protect',
                  desc: 'Preserve a chronological incident record with notes and attachments you fully control, export, or delete.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-white/10 bg-[#101629]/70 p-6 space-y-3"
                >
                  <h3 className="font-display text-lg font-semibold text-white">
                    {item.step}
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section C: Core Features (Asymmetric Bento Grid) */}
        <section
          id="features"
          className="py-20 border-t border-white/10 bg-[#101629]/35"
        >
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-medium text-[#8B5CF6]">
                Core Capabilities
              </p>
              <h2 className="font-display text-3xl font-bold text-white tracking-tight">
                An integrated safety system, not a single panic button.
              </h2>
            </div>

            <div className="grid lg:grid-cols-12 gap-6">
              {/* Marquee Card: AI Companion */}
              <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#101629] p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 text-sm font-medium text-[#22D3EE]">
                    <MessageSquare className="w-4 h-4" />
                    <span>SENTRA AI · Context-Aware Companion</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    Calm, non-alarmist guidance tailored to what you are facing right now.
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed max-w-xl">
                    Whether a driver changes routes unexpectedly or you feel
                    uneasy walking home, SENTRA listens without dismissing your
                    intuition, prioritizes immediate safety, and connects your
                    next action in one tap.
                  </p>
                </div>
                <div className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs text-[#94A3B8]">
                  <div>One-tap stress prompts</div>
                  <div>Immediate danger confirmation</div>
                  <div>Direct trusted-circle escalation</div>
                </div>
              </div>

              {/* Night Transit Photo Card: Journey + Safe Exit */}
              <div className="lg:col-span-5 relative rounded-2xl border border-white/10 overflow-hidden min-h-[280px] flex flex-col justify-end p-7">
                <img
                  src="/src/assets/images/sentra_night_transit_1795883642307.jpg"
                  alt="Well-lit urban transit plaza at night representing Safe Exit destinations"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#080B16] via-[#080B16]/75 to-transparent"
                />
                <div className="relative z-10 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#22D3EE]">
                    <MapPin className="w-4 h-4" />
                    <span>Journey Guardian & Safe Exit Intelligence</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">
                    Scheduled check-ins & open safe venues nearby.
                  </h3>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    Detects missed check-ins, delayed arrivals, and unexpected
                    stops while locating nearby hospitals, police desks, and
                    24-hour pharmacies.
                  </p>
                </div>
              </div>

              {/* Bottom 3 Asymmetric Capabilities */}
              <div className="lg:col-span-4 rounded-2xl border border-white/10 bg-[#080B16]/85 p-7 space-y-3">
                <Shield className="w-5 h-5 text-[#EF4444]" />
                <h3 className="font-display text-lg font-semibold text-white">
                  Smart Emergency Escalation
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Press-and-hold SOS with confirmation & cancel guard, discreet
                  silent trigger, and transparent contact notification logs.
                </p>
              </div>

              <div className="lg:col-span-4 rounded-2xl border border-white/10 bg-[#080B16]/85 p-7 space-y-3">
                <FileText className="w-5 h-5 text-[#8B5CF6]" />
                <h3 className="font-display text-lg font-semibold text-white">
                  Evidence Guardian
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Chronological incident timeline, file attachments, explicit
                  opt-in voice memos, and clean structured summary exports.
                </p>
              </div>

              <div className="lg:col-span-4 rounded-2xl border border-white/10 bg-[#080B16]/85 p-7 space-y-3">
                <Users className="w-5 h-5 text-[#22D3EE]" />
                <h3 className="font-display text-lg font-semibold text-white">
                  Trusted Circle Portal
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Dedicated view for authorized contacts to follow shared
                  journeys, view check-ins, and confirm safe arrivals.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section D & E: Why SENTRA + Privacy First */}
        <section id="privacy" className="py-20 border-t border-white/10">
          <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-medium text-[#22D3EE]">Why SENTRA</p>
              <h2 className="font-display text-3xl font-bold text-white tracking-tight">
                Engineered around realistic human decisions, never surveillance.
              </h2>
              <div className="space-y-4">
                {[
                  'Never labels people dangerous based on assumptions or appearance.',
                  'Never secretly records audio, video, or background GPS.',
                  'Never pretends simulated demonstrations are live emergency dispatches.',
                  'Every escalation confirms user intent unless explicitly configured otherwise.',
                ].map((point) => (
                  <div key={point} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0 mt-0.5" />
                    <span className="text-sm text-[#CBD5E1]">{point}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#101629]/80 p-8 space-y-5">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <Lock className="w-5 h-5 text-[#8B5CF6]" />
                <span>Privacy First Architecture</span>
              </div>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Your safety records, contacts, and location preferences belong
                exclusively to you. Location sharing activates only with
                explicit browser permission and can be revoked anytime. Incident
                logs and voice memos require deliberate action and can be
                exported or permanently deleted with one click.
              </p>
              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-[#94A3B8]">
                  Firebase Auth &amp; Owner-Isolated Storage · Local Demo Mode Included
                </div>
                <button
                  type="button"
                  onClick={onEnterApp}
                  className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open SENTRA Workspace
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Section F: Footer & Contact */}
      <footer className="relative z-10 border-t border-white/10 bg-[#080B16] py-14">
        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <div className="font-display text-lg font-bold text-white">
              SENTRA
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed max-w-sm">
              Beyond SOS. Beyond Safety. Context-aware personal safety and
              trusted coordination platform.
            </p>
            <div className="rounded-xl border border-red-500/25 bg-red-500/5 p-3.5 text-xs text-[#CBD5E1] leading-relaxed">
              <strong className="text-red-300 font-semibold">
                Emergency Disclaimer:
              </strong>{' '}
              SENTRA is a personal safety coordination and documentation tool.
              It does not replace emergency services (911 / 112 / local
              authorities) and does not automatically dispatch law enforcement.
            </div>
          </div>

          <div className="lg:col-span-3 space-y-2.5 text-sm">
            <div className="font-semibold text-white">Navigation</div>
            <ul className="space-y-2 text-[#94A3B8]">
              <li>
                <a href="#problem" className="hover:text-white transition-colors">
                  About SENTRA
                </a>
              </li>
              <li>
                <a
                  href="#features"
                  className="hover:text-white transition-colors"
                >
                  Core Features
                </a>
              </li>
              <li>
                <a href="#privacy" className="hover:text-white transition-colors">
                  Privacy &amp; Consent
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onEnterApp}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Sign In / Dashboard
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-4 space-y-3">
            <div className="text-sm font-semibold text-white">
              Contact &amp; Feedback
            </div>
            {contactSent ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
                Thank you. Your inquiry has been noted.
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-2.5">
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@example.com"
                  aria-label="Contact email"
                  className="w-full rounded-lg bg-[#101629] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
                />
                <input
                  type="text"
                  value={contactNote}
                  onChange={(e) => setContactNote(e.target.value)}
                  placeholder="Questions, partnerships, or safety feedback"
                  aria-label="Contact message"
                  className="w-full rounded-lg bg-[#101629] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
                />
                {contactError && (
                  <p className="text-xs text-red-400">{contactError}</p>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg border border-white/15 hover:border-[#8B5CF6] text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  Send Message
                </button>
              </form>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
