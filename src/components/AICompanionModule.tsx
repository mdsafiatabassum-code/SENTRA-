import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  FileText,
  MapPin,
  Navigation,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { generateDemoCompanionResponse } from '../data/demoSeed';
import type {
  AIActionKey,
  AICompanionMessage,
  Journey,
} from '../types/sentra';

interface AICompanionModuleProps {
  activeJourney: Journey | null;
  trustedContactsCount: number;
  locationAvailable: boolean;
  discreetMode: boolean;
  geminiAvailable: boolean;
  onAction: (action: AIActionKey) => void;
}

const QUICK_ACTIONS = [
  { label: 'I feel unsafe', prompt: 'I feel unsafe right now and need calm guidance.' },
  {
    label: 'Someone is following me',
    prompt:
      'I am walking home and I am worried someone has been following me for the last few minutes.',
  },
  {
    label: 'I need emergency help',
    prompt: 'I need emergency help right now.',
  },
  {
    label: 'I need a safe place',
    prompt: 'I need to find a well-lit open safe place nearby right now.',
  },
  {
    label: 'Share my location',
    prompt: 'I want to share my location with my trusted contacts.',
  },
  {
    label: 'I want to document an incident',
    prompt: 'I want to document an uncomfortable incident that just happened.',
  },
];

const ACTION_META: Record<
  AIActionKey,
  { label: string; icon: React.ReactNode; urgent?: boolean }
> = {
  share_location: {
    label: 'Share Location with Circle',
    icon: <MapPin className="w-3.5 h-3.5" />,
  },
  activate_sos: {
    label: 'Initiate Emergency Escalation',
    icon: <ShieldAlert className="w-3.5 h-3.5" />,
    urgent: true,
  },
  find_safe_exit: {
    label: 'Find Nearby Safe Exit',
    icon: <Compass className="w-3.5 h-3.5" />,
  },
  start_journey: {
    label: 'Start Monitored Journey',
    icon: <Navigation className="w-3.5 h-3.5" />,
  },
  document_incident: {
    label: 'Open Evidence Guardian',
    icon: <FileText className="w-3.5 h-3.5" />,
  },
  contact_circle: {
    label: 'Open Trusted Circle',
    icon: <Users className="w-3.5 h-3.5" />,
  },
};

export const AICompanionModule: React.FC<AICompanionModuleProps> = ({
  activeJourney,
  trustedContactsCount,
  locationAvailable,
  discreetMode,
  geminiAvailable,
  onAction,
}) => {
  const [messages, setMessages] = useState<AICompanionMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content:
        'I am here with you. Tell me what is happening in your own words, or tap a quick option below. You do not need to be certain you are in danger to ask for support.',
      timestamp: new Date().toISOString(),
      source: geminiAvailable ? 'gemini_live' : 'demo_scenario',
      recommendedActions: ['find_safe_exit', 'share_location', 'start_journey'],
      suggestedFollowUps: [
        'My cab driver is taking a different route.',
        'I feel uncomfortable walking alone.',
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [apiNotice, setApiNotice] = useState<string | null>(
    geminiAvailable
      ? null
      : 'Demonstration Mode · Live Gemini API key unavailable on server. Using predefined scenario responses.'
  );
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: AICompanionMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/ai/companion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          context: {
            activeJourney: activeJourney
              ? {
                  destination: activeJourney.destination,
                  travelMode: activeJourney.travelMode,
                  status: activeJourney.status,
                  detectedEventType: activeJourney.detectedEventType,
                }
              : null,
            trustedContactsCount,
            locationAvailable,
            discreetMode,
          },
        }),
      });

      const payload = (await res.json()) as {
        source?: string;
        code?: string;
        error?: string;
        data?: {
          reply: string;
          identifiedConcerns?: string[];
          immediateDangerPrompt?: boolean;
          recommendedActions?: AIActionKey[];
          suggestedFollowUps?: string[];
        };
      };

      if (res.ok && payload.data) {
        setApiNotice(null);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: payload.data!.reply,
            timestamp: new Date().toISOString(),
            source: 'gemini_live',
            identifiedConcerns: payload.data!.identifiedConcerns,
            immediateDangerPrompt: payload.data!.immediateDangerPrompt,
            recommendedActions: payload.data!.recommendedActions,
            suggestedFollowUps: payload.data!.suggestedFollowUps,
          },
        ]);
      } else if (payload.code === 'GEMINI_NOT_CONFIGURED') {
        setApiNotice(
          'Demonstration Mode · Live Gemini API is not configured. Showing predefined scenario responses (clearly labelled, not live AI).'
        );
        const demo = generateDemoCompanionResponse(trimmed);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: demo.reply,
            timestamp: new Date().toISOString(),
            source: 'demo_scenario',
            identifiedConcerns: demo.identifiedConcerns,
            immediateDangerPrompt: demo.immediateDangerPrompt,
            recommendedActions: demo.recommendedActions,
            suggestedFollowUps: demo.suggestedFollowUps,
          },
        ]);
      } else {
        setApiNotice(
          `AI Service Notice: ${payload.error || 'Unable to reach live Gemini model.'}`
        );
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content:
              'I could not reach the live AI companion right now. If you feel unsafe or need immediate support, use the direct safety actions below or contact your trusted circle.',
            timestamp: new Date().toISOString(),
            source: 'demo_scenario',
            immediateDangerPrompt: true,
            recommendedActions: [
              'activate_sos',
              'find_safe_exit',
              'contact_circle',
            ],
          },
        ]);
      }
    } catch {
      setApiNotice(
        'Network issue reaching server. Showing local safety action options.'
      );
      const demo = generateDemoCompanionResponse(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: demo.reply,
          timestamp: new Date().toISOString(),
          source: 'demo_scenario',
          identifiedConcerns: demo.identifiedConcerns,
          immediateDangerPrompt: demo.immediateDangerPrompt,
          recommendedActions: demo.recommendedActions,
          suggestedFollowUps: demo.suggestedFollowUps,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Main Conversational Interface */}
      <div className="lg:col-span-8 rounded-2xl border border-white/10 bg-[#101629] flex flex-col h-[660px] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              SENTRA AI · Context-Aware Safety Companion
            </h2>
            <p className="text-xs text-[#94A3B8]">
              {apiNotice
                ? 'Demonstration Scenario Engine'
                : 'Powered by Gemini 4 Hydrogen · Server-side'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAction('contact_circle')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 hover:border-[#22D3EE] text-xs font-medium text-[#CBD5E1] transition-colors cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-[#22D3EE]" />
            Request Human / Circle Assistance
          </button>
        </div>

        {apiNotice && (
          <div className="px-6 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{apiNotice}</span>
          </div>
        )}

        {/* Quick Actions Strip */}
        <div className="px-6 py-3 border-b border-white/10 bg-[#080B16]/50 flex flex-wrap gap-2">
          {QUICK_ACTIONS.map((qa) => (
            <button
              key={qa.label}
              type="button"
              disabled={sending}
              onClick={() => sendMessage(qa.prompt)}
              className="px-3 py-1.5 rounded-lg border border-white/10 bg-[#101629] hover:border-[#8B5CF6] text-xs font-medium text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
            >
              {qa.label}
            </button>
          ))}
        </div>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              } space-y-2.5`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-[#080B16]/90 border border-white/10 text-[#F8FAFC]'
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-1 text-[11px] opacity-75 font-mono">
                  <span>
                    {msg.role === 'user'
                      ? 'You'
                      : msg.source === 'gemini_live'
                        ? 'SENTRA AI · Live'
                        : 'SENTRA Companion · Demo Scenario'}
                  </span>
                  <span className="tabular-nums">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p>{msg.content}</p>

                {msg.identifiedConcerns && msg.identifiedConcerns.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-white/10 text-xs text-[#94A3B8]">
                    Recognized context: {msg.identifiedConcerns.join(' · ')}
                  </div>
                )}
              </div>

              {/* Immediate Danger Check */}
              {msg.role === 'assistant' && msg.immediateDangerPrompt && (
                <div className="max-w-[85%] rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-red-200 font-medium">
                    Are you in immediate danger right now?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAction('activate_sos')}
                      className="px-3 py-1 rounded-lg bg-[#EF4444] hover:bg-red-500 text-white font-semibold cursor-pointer"
                    >
                      Yes · Start Emergency Help
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        sendMessage('No immediate physical danger right now, show safe options.')
                      }
                      className="px-3 py-1 rounded-lg border border-white/15 text-[#F8FAFC] hover:border-white/30 cursor-pointer"
                    >
                      No, show safe options
                    </button>
                  </div>
                </div>
              )}

              {/* Contextual Action Buttons */}
              {msg.role === 'assistant' &&
                msg.recommendedActions &&
                msg.recommendedActions.length > 0 && (
                  <div className="flex flex-wrap gap-2 max-w-[85%]">
                    {msg.recommendedActions.map((act) => {
                      const meta = ACTION_META[act];
                      if (!meta) return null;
                      return (
                        <button
                          key={act}
                          type="button"
                          onClick={() => onAction(act)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            meta.urgent
                              ? 'bg-[#EF4444]/20 border border-[#EF4444]/50 text-red-200 hover:bg-[#EF4444]/30'
                              : 'bg-[#101629] border border-white/15 text-[#22D3EE] hover:border-[#22D3EE]'
                          }`}
                        >
                          {meta.icon}
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                )}

              {/* Suggested Follow-Ups */}
              {msg.role === 'assistant' &&
                msg.suggestedFollowUps &&
                msg.suggestedFollowUps.length > 0 && (
                  <div className="flex flex-wrap gap-2 max-w-[85%]">
                    {msg.suggestedFollowUps.map((f) => (
                      <button
                        key={f}
                        type="button"
                        disabled={sending}
                        onClick={() => sendMessage(f)}
                        className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#CBD5E1] transition-colors cursor-pointer"
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                )}
            </div>
          ))}
          {sending && (
            <div className="text-xs text-[#94A3B8] font-mono">
              Analyzing your situation calmly...
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-4 border-t border-white/10 bg-[#080B16]/70 flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe what is happening (e.g., 'My cab took a different street')..."
            aria-label="Describe your situation"
            className="flex-1 rounded-xl bg-[#101629] border border-white/10 px-4 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>

      {/* Context & Safety Guardrails Sidebar */}
      <div className="lg:col-span-4 space-y-5">
        <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
            <span>Active Context Shared with Companion</span>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-white/10">
              <span className="text-[#94A3B8]">Trusted Contacts</span>
              <span className="font-mono text-white tabular-nums">
                {trustedContactsCount}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-white/10">
              <span className="text-[#94A3B8]">Location Permission</span>
              <span className="text-white">
                {locationAvailable ? 'Granted' : 'Not Active'}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-[#94A3B8]">Active Journey</span>
              <span className="text-white truncate max-w-[160px]">
                {activeJourney ? activeJourney.destination : 'None'}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-3">
          <h3 className="text-sm font-semibold text-white">
            Example Situations to Try
          </h3>
          <div className="space-y-2">
            {[
              'I am walking home and someone has been following me for the last few minutes.',
              'My cab driver is taking a different route.',
              'I feel uncomfortable but I do not know if I am in danger.',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(sample)}
                className="w-full text-left p-3 rounded-xl bg-[#080B16]/80 border border-white/10 hover:border-[#8B5CF6] text-xs text-[#CBD5E1] leading-relaxed transition-colors cursor-pointer"
              >
                &ldquo;{sample}&rdquo;
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
