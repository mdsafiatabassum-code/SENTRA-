import React, { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Clock, FileText, Navigation, ShieldAlert } from 'lucide-react';
import type {
  EmergencyEvent,
  IncidentReport,
  Journey,
  SafetyCheckIn,
} from '../types/sentra';

interface HistoryAnalyticsModuleProps {
  journeys: Journey[];
  emergencies: EmergencyEvent[];
  incidents: IncidentReport[];
  checkins: SafetyCheckIn[];
}

type HistoryFilter = 'all' | 'resolved' | 'unresolved' | 'journeys' | 'incidents' | 'emergencies';

export const HistoryAnalyticsModule: React.FC<HistoryAnalyticsModuleProps> = ({
  journeys,
  emergencies,
  incidents,
  checkins,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const counts = useMemo(() => {
    const resolvedJourneys = journeys.filter(
      (j) => j.status === 'arrived_safely' || j.status === 'cancelled'
    ).length;
    const resolvedEmergencies = emergencies.filter(
      (e) => e.status === 'resolved' || e.status === 'cancelled'
    ).length;
    const resolvedIncidents = incidents.filter(
      (i) => i.status === 'resolved'
    ).length;

    const totalEvents =
      journeys.length + emergencies.length + incidents.length;
    const resolvedTotal =
      resolvedJourneys + resolvedEmergencies + resolvedIncidents;
    const unresolvedTotal = totalEvents - resolvedTotal;

    return {
      journeys: journeys.length,
      emergencies: emergencies.length,
      incidents: incidents.length,
      checkins: checkins.length,
      resolvedTotal,
      unresolvedTotal,
    };
  }, [journeys, emergencies, incidents, checkins]);

  const timelineItems = useMemo(() => {
    const items: Array<{
      id: string;
      kind: 'journey' | 'emergency' | 'incident' | 'checkin';
      title: string;
      subtitle: string;
      timestamp: string;
      resolved: boolean;
    }> = [];

    journeys.forEach((j) => {
      items.push({
        id: j.id,
        kind: 'journey',
        title: `Journey to ${j.destination}`,
        subtitle: `${j.travelMode} · ${j.status.replace('_', ' ')}${j.isSimulated ? ' · Demo' : ''}`,
        timestamp: j.createdAt || new Date().toISOString(),
        resolved: j.status === 'arrived_safely' || j.status === 'cancelled',
      });
    });

    emergencies.forEach((e) => {
      items.push({
        id: e.id,
        kind: 'emergency',
        title: `Emergency Escalation (${e.triggerType.replace('_', ' ')})`,
        subtitle: `${e.status.replace('_', ' ')} · ${e.locationLabel}`,
        timestamp: e.createdAt || new Date().toISOString(),
        resolved: e.status === 'resolved' || e.status === 'cancelled',
      });
    });

    incidents.forEach((i) => {
      items.push({
        id: i.id,
        kind: 'incident',
        title: i.title,
        subtitle: `Incident (${i.severity}) · ${i.status}`,
        timestamp: i.createdAt || i.occurredAt || new Date().toISOString(),
        resolved: i.status === 'resolved',
      });
    });

    checkins.forEach((c) => {
      items.push({
        id: c.id,
        kind: 'checkin',
        title: c.summary,
        subtitle: c.category.replace('_', ' '),
        timestamp: c.createdAt || new Date().toISOString(),
        resolved: true,
      });
    });

    return items
      .filter((item) => {
        if (filter === 'resolved') return item.resolved;
        if (filter === 'unresolved') return !item.resolved;
        if (filter === 'journeys') return item.kind === 'journey';
        if (filter === 'incidents') return item.kind === 'incident';
        if (filter === 'emergencies') return item.kind === 'emergency';
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
  }, [journeys, emergencies, incidents, checkins, filter]);

  const maxBar = Math.max(
    1,
    counts.journeys,
    counts.checkins,
    counts.incidents,
    counts.emergencies
  );

  const chartBars = [
    { label: 'Journeys', value: counts.journeys, color: '#22D3EE' },
    { label: 'Check-Ins', value: counts.checkins, color: '#22C55E' },
    { label: 'Incidents', value: counts.incidents, color: '#8B5CF6' },
    { label: 'Emergencies', value: counts.emergencies, color: '#EF4444' },
  ];

  return (
    <div className="space-y-6">
      {/* Real Data Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/10 bg-[#101629] p-5">
          <div className="text-xs text-[#94A3B8]">Recorded Journeys</div>
          <div className="font-display text-2xl font-bold text-white mt-1 tabular-nums">
            {counts.journeys}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#101629] p-5">
          <div className="text-xs text-[#94A3B8]">Safety Check-Ins</div>
          <div className="font-display text-2xl font-bold text-white mt-1 tabular-nums">
            {counts.checkins}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#101629] p-5">
          <div className="text-xs text-[#94A3B8]">Resolved Events</div>
          <div className="font-display text-2xl font-bold text-[#22C55E] mt-1 tabular-nums">
            {counts.resolvedTotal}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#101629] p-5">
          <div className="text-xs text-[#94A3B8]">Unresolved / Active</div>
          <div className="font-display text-2xl font-bold text-amber-300 mt-1 tabular-nums">
            {counts.unresolvedTotal}
          </div>
        </div>
      </div>

      {/* Real Activity Breakdown Chart */}
      <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#22D3EE]" />
            Your Logged Activity Breakdown
          </h2>
          <span className="text-xs text-[#94A3B8]">
            Computed strictly from your saved records
          </span>
        </div>

        <div className="space-y-3">
          {chartBars.map((bar) => (
            <div key={bar.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">{bar.label}</span>
                <span className="font-mono text-white tabular-nums">
                  {bar.value}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#080B16] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${(bar.value / maxBar) * 100}%`,
                    backgroundColor: bar.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filterable Timeline */}
      <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="font-display text-lg font-bold text-white">
            Chronological Event History
          </h3>
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#080B16] border border-white/10">
            {(
              [
                ['all', 'All'],
                ['resolved', 'Resolved'],
                ['unresolved', 'Unresolved'],
                ['journeys', 'Journeys'],
                ['incidents', 'Incidents'],
                ['emergencies', 'Emergencies'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {timelineItems.length === 0 ? (
          <div className="rounded-xl bg-[#080B16] border border-white/10 p-6 text-center text-xs text-[#94A3B8]">
            No records match the selected filter.
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {timelineItems.map((item) => (
              <div
                key={`${item.kind}-${item.id}`}
                className="py-3.5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
                    {item.kind === 'journey' && (
                      <Navigation className="w-4 h-4 text-[#22D3EE]" />
                    )}
                    {item.kind === 'emergency' && (
                      <ShieldAlert className="w-4 h-4 text-[#EF4444]" />
                    )}
                    {item.kind === 'incident' && (
                      <FileText className="w-4 h-4 text-[#8B5CF6]" />
                    )}
                    {item.kind === 'checkin' && (
                      <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-white">
                      {item.title}
                    </div>
                    <div className="text-xs text-[#94A3B8] mt-0.5">
                      {item.subtitle}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span
                    className={
                      item.resolved ? 'text-[#22C55E]' : 'text-amber-300'
                    }
                  >
                    {item.resolved ? 'Resolved' : 'Active / Open'}
                  </span>
                  <span className="font-mono text-[#94A3B8] tabular-nums flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(item.timestamp).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
