import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Info,
  MessageSquare,
  Navigation,
  Radio,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  generateDemoRehearsalCoach,
  SAFETY_REHEARSAL_SCENARIOS,
  type RehearsalCoachFeedback,
  type RehearsalOption,
  type RehearsalScenario,
} from '../data/rehearsalScenarios';
import type {
  AppView,
  Journey,
  SafetyRehearsal,
} from '../types/sentra';

interface SafetyRehearsalModuleProps {
  rehearsals: SafetyRehearsal[];
  activeJourney: Journey | null;
  isDemo: boolean;
  geminiAvailable: boolean;
  onCompleteRehearsal: (
    input: Omit<SafetyRehearsal, 'id' | 'ownerId' | 'createdAt'>
  ) => Promise<void>;
  onNavigate: (view: AppView) => void;
}

interface StageRecord {
  stageTitle: string;
  option: RehearsalOption;
  coach: RehearsalCoachFeedback;
}

export const SafetyRehearsalModule: React.FC<SafetyRehearsalModuleProps> = ({
  rehearsals,
  activeJourney,
  isDemo,
  geminiAvailable,
  onCompleteRehearsal,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'library' | 'progress'>('library');
  const [selectedScenario, setSelectedScenario] =
    useState<RehearsalScenario | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [stageRecords, setStageRecords] = useState<StageRecord[]>([]);
  const [currentFeedback, setCurrentFeedback] =
    useState<RehearsalCoachFeedback | null>(null);
  const [currentOption, setCurrentOption] = useState<RehearsalOption | null>(
    null
  );
  const [loadingCoach, setLoadingCoach] = useState(false);
  const [simulationFinished, setSimulationFinished] = useState(false);
  const [savingResult, setSavingResult] = useState(false);

  const completedScenarioIds = useMemo(
    () => new Set(rehearsals.map((r) => r.scenarioId)),
    [rehearsals]
  );

  const practisedTopics = useMemo(
    () => Array.from(new Set(rehearsals.map((r) => r.topic))),
    [rehearsals]
  );

  const progressPct = Math.round(
    (completedScenarioIds.size / SAFETY_REHEARSAL_SCENARIOS.length) * 100
  );

  const averageScore = useMemo(() => {
    if (rehearsals.length === 0) return 0;
    const sum = rehearsals.reduce((acc, r) => acc + r.preparednessScore, 0);
    return Math.round(sum / rehearsals.length);
  }, [rehearsals]);

  const recommendedScenarios = useMemo(() => {
    const uncompleted = SAFETY_REHEARSAL_SCENARIOS.filter(
      (s) => !completedScenarioIds.has(s.id)
    );
    const pool = uncompleted.length > 0 ? uncompleted : SAFETY_REHEARSAL_SCENARIOS;
    if (activeJourney?.travelMode === 'CAB') {
      const cabFirst = pool.find((s) => s.id === 'unexpected-cab-route');
      if (cabFirst) {
        return [cabFirst, ...pool.filter((s) => s.id !== cabFirst.id)].slice(0, 2);
      }
    }
    return pool.slice(0, 2);
  }, [completedScenarioIds, activeJourney]);

  const startScenario = (scenario: RehearsalScenario) => {
    setSelectedScenario(scenario);
    setStageIndex(0);
    setStageRecords([]);
    setCurrentFeedback(null);
    setCurrentOption(null);
    setSimulationFinished(false);
  };

  const exitScenario = () => {
    setSelectedScenario(null);
    setStageIndex(0);
    setStageRecords([]);
    setCurrentFeedback(null);
    setCurrentOption(null);
    setSimulationFinished(false);
  };

  const handleSelectOption = async (option: RehearsalOption) => {
    if (!selectedScenario || loadingCoach) return;
    const stage = selectedScenario.stages[stageIndex];
    setCurrentOption(option);
    setLoadingCoach(true);

    let feedback: RehearsalCoachFeedback | null = null;

    if (geminiAvailable) {
      try {
        const res = await fetch('/api/ai/rehearsal-coach', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scenarioTitle: selectedScenario.title,
            situationPrompt: stage.situation,
            selectedActionLabel: option.label,
            stageOutcome: `${option.outcomeSummary} Benefits: ${option.benefits} Limitations: ${option.limitations}`,
            stepNumber: stageIndex + 1,
            totalSteps: selectedScenario.stages.length,
          }),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            data?: {
              coachingFeedback: string;
              benefits: string;
              limitations: string;
              keyTakeaway: string;
            };
          };
          if (payload.data?.coachingFeedback) {
            feedback = {
              coachingFeedback: payload.data.coachingFeedback,
              benefits: payload.data.benefits,
              limitations: payload.data.limitations,
              keyTakeaway: payload.data.keyTakeaway,
              source: 'gemini_live',
            };
          }
        }
      } catch {
        // Explicit fallback to local demo coach below
      }
    }

    if (!feedback) {
      feedback = generateDemoRehearsalCoach(option);
    }

    setCurrentFeedback(feedback);
    setLoadingCoach(false);
  };

  const handleAdvanceStage = async () => {
    if (!selectedScenario || !currentOption || !currentFeedback) return;
    const stage = selectedScenario.stages[stageIndex];
    const updatedRecords = [
      ...stageRecords,
      {
        stageTitle: stage.title,
        option: currentOption,
        coach: currentFeedback,
      },
    ];
    setStageRecords(updatedRecords);

    if (stageIndex + 1 < selectedScenario.stages.length) {
      setStageIndex(stageIndex + 1);
      setCurrentOption(null);
      setCurrentFeedback(null);
      return;
    }

    const totalWeight = updatedRecords.reduce(
      (sum, rec) => sum + rec.option.readinessWeight,
      0
    );
    const preparednessScore = Math.min(100, Math.max(40, totalWeight));

    setSimulationFinished(true);
    setSavingResult(true);
    try {
      await onCompleteRehearsal({
        scenarioId: selectedScenario.id,
        scenarioTitle: selectedScenario.title,
        topic: selectedScenario.topic,
        selectedActions: updatedRecords.map((r) => r.option.label),
        aiFeedbackNotes: updatedRecords.map((r) => r.coach.coachingFeedback),
        preparednessScore,
        lessonsLearned: updatedRecords.map((r) => r.coach.keyTakeaway),
        completedAt: new Date().toISOString(),
      });
    } finally {
      setSavingResult(false);
    }
  };

  // Active Interactive Simulation View
  if (selectedScenario) {
    const totalStages = selectedScenario.stages.length;
    const activeStage = selectedScenario.stages[stageIndex];
    const finalScore = Math.min(
      100,
      Math.max(
        40,
        stageRecords.reduce((sum, rec) => sum + rec.option.readinessWeight, 0)
      )
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={exitScenario}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/10 bg-[#101629] hover:border-[#8B5CF6] text-xs font-medium text-[#CBD5E1] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Scenario Library
          </button>

          <div className="text-xs font-mono text-[#94A3B8]">
            {selectedScenario.topic} · {selectedScenario.durationLabel}
          </div>
        </div>

        {!simulationFinished ? (
          <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 sm:p-8 space-y-6">
            {/* Step Progress Header */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-[#22D3EE]">
                    Stage {stageIndex + 1} of {totalStages} · Interactive Rehearsal
                  </div>
                  <h2 className="font-display text-xl font-bold text-white mt-1">
                    {selectedScenario.title}
                  </h2>
                </div>
                <span className="text-xs text-[#94A3B8]">
                  Calm decision practice · No rush
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {selectedScenario.stages.map((st, idx) => (
                  <div
                    key={st.id}
                    className={`h-1.5 rounded-full transition-colors ${
                      idx < stageIndex
                        ? 'bg-[#22C55E]'
                        : idx === stageIndex
                          ? 'bg-[#8B5CF6]'
                          : 'bg-white/10'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Situation Card */}
            <div className="rounded-2xl border border-white/10 bg-[#080B16] p-5 sm:p-6 space-y-2">
              <div className="text-xs font-semibold text-[#8B5CF6]">
                {activeStage.title}
              </div>
              <p className="text-sm sm:text-base text-[#F8FAFC] leading-relaxed">
                {activeStage.situation}
              </p>
            </div>

            {/* Decision Options */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#CBD5E1]">
                Choose how you would like to rehearse responding:
              </div>
              <div className="space-y-2.5">
                {activeStage.options.map((opt) => {
                  const isSelected = currentOption?.id === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={loadingCoach}
                      onClick={() => handleSelectOption(opt)}
                      className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer disabled:opacity-60 ${
                        isSelected
                          ? 'border-[#22D3EE] bg-[#22D3EE]/10 text-white'
                          : 'border-white/10 bg-[#080B16]/75 hover:border-[#8B5CF6] text-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-sm font-medium leading-snug">
                          {opt.label}
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* AI Safety Coach Feedback */}
            {loadingCoach && (
              <div className="rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 p-4 text-xs text-[#CBD5E1] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#8B5CF6] animate-pulse" />
                Preparing supportive coaching reflection...
              </div>
            )}

            {currentFeedback && currentOption && !loadingCoach && (
              <div className="rounded-2xl border border-[#22D3EE]/30 bg-[#080B16] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#22D3EE] flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    SENTRA Safety Coach Reflection
                  </div>
                  <span className="text-[11px] font-mono text-[#94A3B8]">
                    {currentFeedback.source === 'gemini_live'
                      ? 'Gemini AI Safety Coach'
                      : 'Local Rehearsal Coach Fallback'}
                  </span>
                </div>

                <p className="text-sm text-[#F8FAFC] leading-relaxed">
                  {currentFeedback.coachingFeedback}
                </p>

                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-[#22C55E]/25 bg-[#22C55E]/5 p-3.5 space-y-1">
                    <div className="font-semibold text-[#22C55E]">
                      Practical Benefits
                    </div>
                    <p className="text-[#CBD5E1] leading-relaxed">
                      {currentFeedback.benefits}
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 space-y-1">
                    <div className="font-semibold text-amber-300">
                      Limitations &amp; Context
                    </div>
                    <p className="text-[#CBD5E1] leading-relaxed">
                      {currentFeedback.limitations}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
                  <div className="text-xs text-[#94A3B8]">
                    Takeaway:{' '}
                    <span className="text-white font-medium">
                      {currentFeedback.keyTakeaway}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleAdvanceStage}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                  >
                    {stageIndex + 1 < totalStages
                      ? 'Continue to Next Stage'
                      : 'Complete & View Learning Summary'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* End-of-Scenario Personalized Learning Summary */
          <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-mono text-[#22C55E] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Rehearsal Completed {savingResult ? '· Saving...' : '· Saved to Progress'}
                </div>
                <h2 className="font-display text-2xl font-bold text-white">
                  {selectedScenario.title} · Learning Summary
                </h2>
              </div>

              <div className="rounded-2xl border border-[#22D3EE]/35 bg-[#080B16] px-5 py-3 text-right">
                <div className="text-[11px] text-[#94A3B8]">
                  Scenario Preparedness Score
                </div>
                <div className="font-display text-2xl font-bold text-[#22D3EE] tabular-nums">
                  {finalScore} / 100
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-2.5 text-xs text-amber-200 leading-relaxed">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
              <span>
                <strong>Important Context:</strong> This preparedness score
                measures your participation and familiarity with calmer planning
                habits inside this practice scenario. It does{' '}
                <strong>not</strong> measure or predict real-world ability to
                survive an emergency, and no single checklist guarantees safety in
                unpredictable situations.
              </span>
            </div>

            {/* Selected Actions Breakdown */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Actions You Selected &amp; Lessons Learned
              </h3>
              <div className="space-y-2.5">
                {stageRecords.map((rec, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-white/10 bg-[#080B16] p-4 space-y-1.5"
                  >
                    <div className="text-[11px] font-mono text-[#94A3B8]">
                      {rec.stageTitle}
                    </div>
                    <div className="text-sm font-semibold text-white">
                      {rec.option.label}
                    </div>
                    <p className="text-xs text-[#CBD5E1]">
                      Key lesson: {rec.coach.keyTakeaway}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-white/10 bg-[#080B16] p-5 space-y-2.5">
                <h3 className="text-xs font-semibold text-[#22D3EE]">
                  Important Safety Considerations
                </h3>
                <ul className="space-y-2 text-xs text-[#CBD5E1] list-disc pl-4 leading-relaxed">
                  {selectedScenario.importantConsiderations.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#080B16] p-5 space-y-2.5">
                <h3 className="text-xs font-semibold text-[#8B5CF6]">
                  Alternative Actions to Keep in Mind
                </h3>
                <ul className="space-y-2 text-xs text-[#CBD5E1] list-disc pl-4 leading-relaxed">
                  {selectedScenario.alternativeActions.map((alt, idx) => (
                    <li key={idx}>{alt}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Integration with Existing SENTRA Tools */}
            <div className="rounded-xl border border-white/10 bg-[#080B16]/80 p-5 space-y-3">
              <div className="text-xs font-semibold text-white">
                Practice with SENTRA&apos;s Connected Safety Tools
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate(selectedScenario.recommendedRouteView)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                >
                  Open Recommended Tool
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('rescue-relay')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 hover:border-[#22D3EE] text-xs text-[#CBD5E1] cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5 text-[#22D3EE]" />
                  Rescue Relay
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('journey')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 hover:border-[#22D3EE] text-xs text-[#CBD5E1] cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#22D3EE]" />
                  Journey Guardian
                </button>
                <button
                  type="button"
                  onClick={() => startScenario(selectedScenario)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 hover:border-white/30 text-xs text-[#94A3B8] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Replay Scenario
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Metrics Strip */}
      <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-mono text-[#22D3EE]">
              <BookOpenCheck className="w-4 h-4" />
              <span>
                SENTRA Safety Rehearsal · Interactive Preparedness Simulator
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Practise Calm Decisions Before Real Situations Happen
            </h2>
            <p className="text-xs text-[#94A3B8] max-w-2xl leading-relaxed">
              Walk through realistic travel, nighttime, low-battery, and discreet
              safety scenarios with supportive AI coaching. Designed to build
              confidence without fear-based messaging.
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#080B16] border border-white/10">
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'library'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Scenario Library ({SAFETY_REHEARSAL_SCENARIOS.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('progress')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'progress'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Progress Dashboard ({rehearsals.length})
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#080B16] border border-white/10 p-4">
            <div className="text-xs text-[#94A3B8]">Scenarios Completed</div>
            <div className="font-display text-xl font-bold text-white mt-1 tabular-nums">
              {completedScenarioIds.size} / {SAFETY_REHEARSAL_SCENARIOS.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#080B16] border border-white/10 p-4">
            <div className="text-xs text-[#94A3B8]">Topics Practised</div>
            <div className="font-display text-xl font-bold text-[#22D3EE] mt-1 tabular-nums">
              {practisedTopics.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#080B16] border border-white/10 p-4">
            <div className="text-xs text-[#94A3B8]">Total Simulations Run</div>
            <div className="font-display text-xl font-bold text-white mt-1 tabular-nums">
              {rehearsals.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#080B16] border border-white/10 p-4">
            <div className="text-xs text-[#94A3B8]">Avg. Preparedness Score</div>
            <div className="font-display text-xl font-bold text-[#22C55E] mt-1 tabular-nums">
              {rehearsals.length > 0 ? `${averageScore} / 100` : 'Not started'}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#CBD5E1]">Curriculum Completion</span>
            <span className="font-mono text-[#22D3EE] tabular-nums">
              {progressPct}% ·{' '}
              {geminiAvailable && !isDemo
                ? 'Live Gemini Safety Coach Ready'
                : geminiAvailable
                  ? 'Live Gemini Coach Enabled (Demo Mode Persistence)'
                  : 'Local Coach Mode'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#080B16] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {activeTab === 'library' ? (
        <div className="space-y-6">
          {/* Context-Aware Recommended Scenarios */}
          {recommendedScenarios.length > 0 && (
            <div className="rounded-2xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#22D3EE]" />
                  {activeJourney?.travelMode === 'CAB'
                    ? 'Recommended for Your Active Cab Journey'
                    : 'Recommended Next Scenarios'}
                </h3>
                <span className="text-[11px] text-[#CBD5E1]">
                  Integrated with SENTRA Journey &amp; SOS workflows
                </span>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                {recommendedScenarios.map((sc) => (
                  <div
                    key={sc.id}
                    className="rounded-xl border border-white/10 bg-[#080B16]/85 p-4 flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {sc.title}
                      </div>
                      <div className="text-[11px] text-[#94A3B8] truncate">
                        {sc.contextTag} · {sc.durationLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startScenario(sc)}
                      className="px-3.5 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Start
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6 Realistic Scenario Cards */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {SAFETY_REHEARSAL_SCENARIOS.map((sc) => {
              const latestRun = rehearsals.find((r) => r.scenarioId === sc.id);
              return (
                <div
                  key={sc.id}
                  className="rounded-2xl border border-white/10 bg-[#101629] p-6 flex flex-col justify-between space-y-4 hover:border-[#8B5CF6]/50 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-[#22D3EE] truncate">
                        {sc.contextTag}
                      </span>
                      {latestRun ? (
                        <span className="text-[#22C55E] shrink-0">
                          Practised · {latestRun.preparednessScore}/100
                        </span>
                      ) : (
                        <span className="text-[#94A3B8] shrink-0">
                          {sc.durationLabel}
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-base font-bold text-white leading-snug">
                      {sc.title}
                    </h3>

                    <p className="text-xs text-[#94A3B8] leading-relaxed">
                      {sc.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                    <span className="text-[11px] text-[#CBD5E1] truncate">
                      {sc.topic}
                    </span>
                    <button
                      type="button"
                      onClick={() => startScenario(sc)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      {latestRun ? 'Rehearse Again' : 'Start Simulation'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Progress Dashboard Tab */
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-[#22D3EE]" />
                Previous Simulations History
              </h3>
              <span className="text-xs text-[#94A3B8] tabular-nums">
                {rehearsals.length} saved session{rehearsals.length === 1 ? '' : 's'}
              </span>
            </div>

            {rehearsals.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#080B16] p-8 text-center text-xs text-[#94A3B8]">
                No rehearsals completed yet. Choose any scenario from the
                Scenario Library to begin building preparedness habits.
              </div>
            ) : (
              <div className="space-y-3">
                {rehearsals.map((reh) => {
                  const matchedScenario = SAFETY_REHEARSAL_SCENARIOS.find(
                    (s) => s.id === reh.scenarioId
                  );
                  return (
                    <div
                      key={reh.id}
                      className="rounded-xl border border-white/10 bg-[#080B16] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-white">
                            {reh.scenarioTitle}
                          </div>
                          <div className="text-xs text-[#94A3B8]">
                            {reh.topic} ·{' '}
                            {new Date(reh.completedAt).toLocaleString()}
                          </div>
                        </div>
                        <span className="font-mono text-xs text-[#22C55E] tabular-nums">
                          Preparedness: {reh.preparednessScore}/100
                        </span>
                      </div>

                      {reh.lessonsLearned && reh.lessonsLearned.length > 0 && (
                        <div className="text-xs text-[#CBD5E1] space-y-1 pt-1 border-t border-white/10">
                          <div className="text-[11px] text-[#94A3B8]">
                            Key Takeaways Practised:
                          </div>
                          {reh.lessonsLearned.map((lesson, i) => (
                            <div key={i}>• {lesson}</div>
                          ))}
                        </div>
                      )}

                      {matchedScenario && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => startScenario(matchedScenario)}
                            className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
                          >
                            Practise this scenario again →
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
                Topics Practised
              </h3>
              {practisedTopics.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  Topics you complete will appear here as you progress across
                  the 6 rehearsal scenarios.
                </p>
              ) : (
                <ul className="space-y-2 text-xs text-[#CBD5E1]">
                  {practisedTopics.map((topic) => (
                    <li
                      key={topic}
                      className="flex items-center gap-2 rounded-lg bg-[#080B16] border border-white/10 px-3 py-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                      {topic}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-white">
                Connected SENTRA Safety Modules
              </h3>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Apply what you practise directly inside SENTRA&apos;s active
                coordination, guidance, and documentation workflows.
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => onNavigate('rescue-relay')}
                  className="flex items-center gap-2 p-3 rounded-xl border border-white/10 bg-[#080B16] hover:border-[#22D3EE] text-white cursor-pointer"
                >
                  <Radio className="w-4 h-4 text-[#22D3EE]" />
                  Rescue Relay
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('companion')}
                  className="flex items-center gap-2 p-3 rounded-xl border border-white/10 bg-[#080B16] hover:border-[#8B5CF6] text-white cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-[#8B5CF6]" />
                  SENTRA AI
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('safe-exit')}
                  className="flex items-center gap-2 p-3 rounded-xl border border-white/10 bg-[#080B16] hover:border-[#22D3EE] text-white cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-[#22D3EE]" />
                  Safe Exit
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('aftercare')}
                  className="flex items-center gap-2 p-3 rounded-xl border border-white/10 bg-[#080B16] hover:border-[#8B5CF6] text-white cursor-pointer"
                >
                  <HeartHandshake className="w-4 h-4 text-[#8B5CF6]" />
                  Aftercare
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
