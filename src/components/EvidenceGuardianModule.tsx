import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Mic,
  Paperclip,
  Square,
  Trash2,
} from 'lucide-react';
import type { IncidentReport, IncidentSeverity } from '../types/sentra';

interface EvidenceGuardianModuleProps {
  incidents: IncidentReport[];
  isDemo: boolean;
  currentLocationLabel: string;
  onCreateIncident: (
    input: Omit<IncidentReport, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'localAttachments'>
  ) => Promise<void>;
  onToggleStatus: (incident: IncidentReport) => Promise<void>;
  onDeleteIncident: (incidentId: string) => Promise<void>;
}

export const EvidenceGuardianModule: React.FC<EvidenceGuardianModuleProps> = ({
  incidents,
  isDemo,
  currentLocationLabel,
  onCreateIncident,
  onToggleStatus,
  onDeleteIncident,
}) => {
  const [title, setTitle] = useState('');
  const [occurredAt, setOccurredAt] = useState(
    new Date().toISOString().slice(0, 16)
  );
  const [locationLabel, setLocationLabel] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverity>('moderate');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Explicit opt-in voice memo recorder (never secret!)
  const [recording, setRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);

  const [exportingId, setExportingId] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const names = files.map((f) => `${f.name} (${Math.ceil(f.size / 1024)} KB)`);
    setAttachments((prev) => [...prev, ...names].slice(0, 10));
  };

  const startExplicitRecording = async () => {
    setAudioError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const elapsed = Math.max(
          1,
          Math.round((Date.now() - recordStartRef.current) / 1000)
        );
        setAudioUrl(url);
        setAttachments((prev) =>
          [...prev, `explicit_voice_memo_${elapsed}s.webm`].slice(0, 10)
        );
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorderRef.current = recorder;
      recordStartRef.current = Date.now();
      recorder.start();
      setRecording(true);
      setRecordSecs(0);
      timerRef.current = window.setInterval(() => {
        setRecordSecs((s) => s + 1);
      }, 1000);
    } catch {
      setAudioError(
        'Microphone permission was denied or unavailable. No audio was recorded.'
      );
    }
  };

  const stopExplicitRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSaving(true);
    try {
      await onCreateIncident({
        title: title.trim(),
        description: description.trim(),
        occurredAt,
        locationLabel: locationLabel.trim(),
        severity,
        notes: notes.trim(),
        attachmentNames: attachments,
        status: 'open',
      });
      setTitle('');
      setDescription('');
      setNotes('');
      setAttachments([]);
      setAudioUrl(null);
    } finally {
      setSaving(false);
    }
  };

  const handleExportSummary = async (incident: IncidentReport) => {
    setExportingId(incident.id);
    let summaryText = [
      `SENTRA INCIDENT RECORD`,
      `======================`,
      `Title: ${incident.title}`,
      `Occurred At: ${incident.occurredAt}`,
      `Location: ${incident.locationLabel || 'Not provided'}`,
      `Severity: ${incident.severity}`,
      `Status: ${incident.status}`,
      ``,
      `Description:`,
      incident.description,
      ``,
      `Notes:`,
      incident.notes || 'None',
      ``,
      `Attachments:`,
      incident.attachmentNames?.length
        ? incident.attachmentNames.join(', ')
        : 'None',
    ].join('\n');

    try {
      const res = await fetch('/api/ai/incident-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(incident),
      });
      if (res.ok) {
        const data = (await res.json()) as { summary?: string };
        if (data.summary) {
          summaryText = `${data.summary}\n\n---\nAttachments: ${
            incident.attachmentNames?.join(', ') || 'None'
          }`;
        }
      }
    } catch {
      // Fallback to clean deterministic text export
    }

    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentra-incident-${incident.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setExportingId(null);
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Create Incident Report */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4"
      >
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#8B5CF6]" />
            Document Incident
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Preserve accurate details while they are fresh. Records are private
            and belong solely to you.
          </p>
        </div>

        <div className="rounded-xl bg-[#080B16]/80 border border-white/10 p-3 flex items-start gap-2.5 text-xs text-[#94A3B8]">
          <Lock className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
          <span>
            Storage notice:{' '}
            {isDemo
              ? 'Stored locally in your browser (Demonstration Mode). You can export or delete anytime.'
              : 'Stored privately in your owner-isolated Firestore vault. You can export or delete anytime.'}
          </span>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#CBD5E1]">
            Incident Title *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Brief summary of what occurred"
            className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD5E1]">
              Date &amp; Time *
            </label>
            <input
              type="datetime-local"
              required
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD5E1]">
              Severity
            </label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as IncidentSeverity)}
              className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
            >
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-medium text-[#CBD5E1]">
              Location (optional)
            </label>
            <button
              type="button"
              onClick={() => setLocationLabel(currentLocationLabel)}
              className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
            >
              Use current label
            </button>
          </div>
          <input
            type="text"
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            placeholder="Street intersection, transit stop, or venue"
            className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2 text-sm text-white placeholder:text-[#64748B]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#CBD5E1]">
            What Happened *
          </label>
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe sequence of events, vehicle/location details, or observations..."
            className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#CBD5E1]">
            Personal Notes (optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Witnesses, reference numbers, follow-up steps"
            className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2 text-xs text-white placeholder:text-[#64748B]"
          />
        </div>

        {/* Attachments & Explicit Voice Memo */}
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-[#080B16] hover:border-[#8B5CF6] text-xs font-medium text-white cursor-pointer">
              <Paperclip className="w-3.5 h-3.5" />
              Attach Photo / Document
              <input
                type="file"
                multiple
                accept="image/*,.pdf,.txt,.doc,.docx"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {!recording ? (
              <button
                type="button"
                onClick={startExplicitRecording}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-[#080B16] hover:border-[#22D3EE] text-xs font-medium text-white cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5 text-[#22D3EE]" />
                Record Explicit Voice Note
              </button>
            ) : (
              <button
                type="button"
                onClick={stopExplicitRecording}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EF4444] text-white text-xs font-semibold cursor-pointer tabular-nums"
              >
                <Square className="w-3.5 h-3.5" />
                Stop Recording ({recordSecs}s)
              </button>
            )}
          </div>

          {audioError && <p className="text-xs text-amber-300">{audioError}</p>}
          {audioUrl && (
            <audio controls src={audioUrl} className="w-full h-9" />
          )}

          {attachments.length > 0 && (
            <div className="text-xs text-[#94A3B8] space-y-1">
              {attachments.map((name, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="truncate">{name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments(attachments.filter((_, idx) => idx !== i))
                    }
                    className="text-red-400 hover:underline ml-2 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={saving || !title.trim() || !description.trim()}
          className="w-full py-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'Saving Record...' : 'Save to Evidence Guardian'}
        </button>
      </form>

      {/* Right: Chronological Timeline */}
      <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              Chronological Incident Timeline
            </h3>
            <p className="text-xs text-[#94A3B8]">
              {incidents.length} recorded{' '}
              {incidents.length === 1 ? 'entry' : 'entries'}
            </p>
          </div>
        </div>

        {incidents.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#080B16]/70 p-8 text-center text-sm text-[#94A3B8]">
            No incident records saved yet. Use the form on the left to create a
            chronological record.
          </div>
        ) : (
          <div className="space-y-4">
            {incidents.map((inc) => (
              <div
                key={inc.id}
                className="rounded-xl border border-white/10 bg-[#080B16]/80 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-[#94A3B8] tabular-nums">
                      {inc.occurredAt.replace('T', ' ')} · Severity:{' '}
                      <span
                        className={
                          inc.severity === 'critical' || inc.severity === 'high'
                            ? 'text-red-400'
                            : 'text-[#22D3EE]'
                        }
                      >
                        {inc.severity}
                      </span>{' '}
                      ·{' '}
                      {inc.status === 'resolved'
                        ? 'Resolved'
                        : inc.status === 'draft'
                          ? 'Draft'
                          : 'Open'}
                    </div>
                    <h4 className="font-display text-base font-semibold text-white">
                      {inc.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={exportingId === inc.id}
                      onClick={() => handleExportSummary(inc)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/15 hover:border-[#22D3EE] text-xs text-white cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {exportingId === inc.id ? 'Exporting...' : 'Export'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleStatus(inc)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/15 hover:border-[#22C55E] text-xs text-[#CBD5E1] cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {inc.status === 'resolved' ? 'Reopen' : 'Resolve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteIncident(inc.id)}
                      aria-label="Delete incident record"
                      className="p-1.5 rounded-lg text-[#94A3B8] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-[#CBD5E1] leading-relaxed">
                  {inc.description}
                </p>

                <div className="flex flex-wrap gap-4 text-xs text-[#94A3B8] pt-1">
                  {inc.locationLabel && <span>Location: {inc.locationLabel}</span>}
                  {inc.notes && <span>Notes: {inc.notes}</span>}
                  {inc.attachmentNames && inc.attachmentNames.length > 0 && (
                    <span>
                      Attachments: {inc.attachmentNames.join(', ')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
