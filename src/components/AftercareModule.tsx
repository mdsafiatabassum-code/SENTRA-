import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  FileCheck2,
  FilePlus2,
  HeartHandshake,
  Info,
  Lock,
  MessageSquare,
  Paperclip,
  Phone,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { generateDemoAftercareSummary } from '../data/demoSeed';
import type {
  AftercareStructuredSummary,
  EvidenceTimelineItem,
  IncidentCategory,
  IncidentReport,
  IncidentSeverity,
} from '../types/sentra';

interface AftercareModuleProps {
  incidents: IncidentReport[];
  isDemo: boolean;
  geminiAvailable: boolean;
  currentLocationLabel: string;
  onCreateIncident: (
    input: Omit<
      IncidentReport,
      'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'localAttachments'
    >
  ) => Promise<void>;
  onUpdateIncident: (
    incidentId: string,
    updates: Partial<{
      title: string;
      category: IncidentCategory;
      description: string;
      occurredAt: string;
      locationLabel: string;
      peopleInvolved: string;
      severity: IncidentSeverity;
      notes: string;
      attachmentNames: string[];
      evidenceItems: EvidenceTimelineItem[];
      aiSummary: AftercareStructuredSummary;
      status: IncidentReport['status'];
    }>
  ) => Promise<void>;
  onDeleteIncident: (incidentId: string) => Promise<void>;
  onOpenCompanion: () => void;
}

const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  harassment: 'Harassment',
  stalking: 'Following / Stalking Concern',
  unsafe_transit: 'Unsafe Transit / Cab Incident',
  unwanted_attention: 'Unwanted Public Attention',
  verbal_threat: 'Verbal Threat / Intimidation',
  other: 'Other Safety Incident',
};

export const AftercareModule: React.FC<AftercareModuleProps> = ({
  incidents,
  isDemo,
  geminiAvailable,
  currentLocationLabel,
  onCreateIncident,
  onUpdateIncident,
  onDeleteIncident,
  onOpenCompanion,
}) => {
  const [subTab, setSubTab] = useState<'document' | 'evidence' | 'guidance' | 'directory'>('document');

  // Form state for create / edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IncidentCategory>('unsafe_transit');
  const [occurredAt, setOccurredAt] = useState(new Date().toISOString().slice(0, 16));
  const [locationLabel, setLocationLabel] = useState('');
  const [peopleInvolved, setPeopleInvolved] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverity>('moderate');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [attachmentNames, setAttachmentNames] = useState<string[]>([]);
  const [evidenceItems, setEvidenceItems] = useState<EvidenceTimelineItem[]>([]);
  const [aiSummary, setAiSummary] = useState<AftercareStructuredSummary | undefined>(
    undefined
  );

  const [organising, setOrganising] = useState(false);
  const [organiseNotice, setOrganiseNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Evidence organiser tab state
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(
    incidents[0]?.id || ''
  );
  const [evKind, setEvKind] = useState<EvidenceTimelineItem['kind']>('screenshot');
  const [evLabel, setEvLabel] = useState('');
  const [evNote, setEvNote] = useState('');

  // PDF Export customization toggles
  const [pdfIncludeLocation, setPdfIncludeLocation] = useState(true);
  const [pdfIncludePeople, setPdfIncludePeople] = useState(true);
  const [pdfIncludeNotes, setPdfIncludeNotes] = useState(true);
  const [pdfIncludeAi, setPdfIncludeAi] = useState(true);
  const [pdfIncludeEvidence, setPdfIncludeEvidence] = useState(true);

  const [directoryRegion, setDirectoryRegion] = useState<'india' | 'global'>('india');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) || incidents[0] || null,
    [incidents, selectedIncidentId]
  );

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('unsafe_transit');
    setOccurredAt(new Date().toISOString().slice(0, 16));
    setLocationLabel('');
    setPeopleInvolved('');
    setSeverity('moderate');
    setDescription('');
    setNotes('');
    setAttachmentNames([]);
    setEvidenceItems([]);
    setAiSummary(undefined);
    setOrganiseNotice(null);
  };

  const loadForEdit = (inc: IncidentReport) => {
    setEditingId(inc.id);
    setTitle(inc.title);
    setCategory(inc.category || 'other');
    setOccurredAt(inc.occurredAt || new Date().toISOString().slice(0, 16));
    setLocationLabel(inc.locationLabel || '');
    setPeopleInvolved(inc.peopleInvolved || '');
    setSeverity(inc.severity);
    setDescription(inc.description);
    setNotes(inc.notes || '');
    setAttachmentNames(inc.attachmentNames || []);
    setEvidenceItems(inc.evidenceItems || []);
    setAiSummary(inc.aiSummary);
    setOrganiseNotice(null);
    setSubTab('document');
  };

  const handleFileAttach = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: EvidenceTimelineItem['kind'] = 'photo'
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const now = new Date().toISOString();
    const newNames = files.map((f) => `${f.name} (${Math.ceil(f.size / 1024)} KB)`);
    const newItems: EvidenceTimelineItem[] = files.map((f, idx) => ({
      id: `ev-${Date.now()}-${idx}`,
      kind: f.type.startsWith('image/') ? kind : 'document',
      label: `${f.name} (${Math.ceil(f.size / 1024)} KB)`,
      capturedAt: now,
    }));
    setAttachmentNames((prev) => [...prev, ...newNames].slice(0, 10));
    setEvidenceItems((prev) => [...prev, ...newItems].slice(0, 20));
  };

  const handleOrganiseWithAI = async () => {
    if (!description.trim()) return;
    setOrganising(true);
    setOrganiseNotice(null);

    if (geminiAvailable) {
      try {
        const res = await fetch('/api/ai/aftercare-organise', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim() || 'Incident Record',
            category,
            occurredAt,
            locationLabel: locationLabel.trim(),
            peopleInvolved: peopleInvolved.trim(),
            rawDescription: description.trim(),
          }),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            data: Omit<AftercareStructuredSummary, 'source' | 'generatedAt'>;
          };
          setAiSummary({
            ...payload.data,
            source: 'gemini_live',
            generatedAt: new Date().toISOString(),
          });
          setOrganising(false);
          return;
        }
      } catch {
        // Fall through cleanly with explicit label
      }
    }

    const demoParsed = generateDemoAftercareSummary({
      title: title.trim() || 'Incident Record',
      occurredAt,
      locationLabel: locationLabel.trim(),
      peopleInvolved: peopleInvolved.trim(),
      rawDescription: description.trim(),
    });
    setAiSummary(demoParsed);
    setOrganiseNotice(
      geminiAvailable
        ? 'Live Gemini response could not be reached; using local demonstration organiser instead.'
        : 'Using Local Demonstration Organiser (Gemini API key not configured).'
    );
    setOrganising(false);
  };

  const handleSaveReport = async (targetStatus: 'draft' | 'open') => {
    if (!title.trim() || !description.trim()) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      if (editingId) {
        await onUpdateIncident(editingId, {
          title: title.trim(),
          category,
          description: description.trim(),
          occurredAt,
          locationLabel: locationLabel.trim(),
          peopleInvolved: peopleInvolved.trim(),
          severity,
          notes: notes.trim(),
          attachmentNames,
          evidenceItems,
          aiSummary,
          status: targetStatus,
        });
        setStatusMessage(
          targetStatus === 'draft'
            ? 'Updated incident draft privately.'
            : 'Updated saved incident report.'
        );
      } else {
        await onCreateIncident({
          title: title.trim(),
          category,
          description: description.trim(),
          occurredAt,
          locationLabel: locationLabel.trim(),
          peopleInvolved: peopleInvolved.trim(),
          severity,
          notes: notes.trim(),
          attachmentNames,
          evidenceItems,
          aiSummary,
          status: targetStatus,
        });
        setStatusMessage(
          targetStatus === 'draft'
            ? 'Saved draft report privately.'
            : 'Incident report saved privately.'
        );
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleAddEvidenceToSelected = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncident || !evLabel.trim()) return;
    const nextItem: EvidenceTimelineItem = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: evKind,
      label: evLabel.trim().slice(0, 180),
      note: evNote.trim().slice(0, 400) || undefined,
      capturedAt: new Date().toISOString(),
    };
    const nextItems = [...(selectedIncident.evidenceItems || []), nextItem].slice(0, 20);
    const nextNames = Array.from(
      new Set([...(selectedIncident.attachmentNames || []), nextItem.label])
    ).slice(0, 10);

    await onUpdateIncident(selectedIncident.id, {
      evidenceItems: nextItems,
      attachmentNames: nextNames,
    });
    setEvLabel('');
    setEvNote('');
  };

  const handleAttachFileToSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: EvidenceTimelineItem['kind']
  ) => {
    if (!selectedIncident) return;
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const now = new Date().toISOString();
    const added: EvidenceTimelineItem[] = files.map((f, idx) => ({
      id: `ev-${Date.now()}-${idx}`,
      kind,
      label: `${f.name} (${Math.ceil(f.size / 1024)} KB)`,
      capturedAt: now,
    }));
    const nextItems = [...(selectedIncident.evidenceItems || []), ...added].slice(0, 20);
    const nextNames = Array.from(
      new Set([
        ...(selectedIncident.attachmentNames || []),
        ...added.map((a) => a.label),
      ])
    ).slice(0, 10);

    await onUpdateIncident(selectedIncident.id, {
      evidenceItems: nextItems,
      attachmentNames: nextNames,
    });
  };

  const handleRemoveEvidenceItem = async (inc: IncidentReport, itemId: string) => {
    const nextItems = (inc.evidenceItems || []).filter((item) => item.id !== itemId);
    await onUpdateIncident(inc.id, { evidenceItems: nextItems });
  };

  const handleExportPdf = (inc: IncidentReport) => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 48;
    const maxWidth = pageWidth - margin * 2;
    let y = 52;

    const addWrappedBlock = (
      heading: string,
      lines: string[],
      fontSize = 10
    ) => {
      if (y > 740) {
        doc.addPage();
        y = 52;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(heading, margin, y);
      y += 16;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(fontSize);
      lines.forEach((rawLine) => {
        const wrapped = doc.splitTextToSize(rawLine, maxWidth) as string[];
        wrapped.forEach((line) => {
          if (y > 760) {
            doc.addPage();
            y = 52;
          }
          doc.text(line, margin, y);
          y += 14;
        });
      });
      y += 10;
    };

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('SENTRA AFTERCARE · INCIDENT SUMMARY REPORT', margin, y);
    y += 18;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `Generated: ${new Date().toLocaleString()} · Private User-Controlled Export`,
      margin,
      y
    );
    y += 22;

    const metaLines = [
      `Incident ID: ${inc.id}`,
      `Title: ${inc.title}`,
      `Category: ${CATEGORY_LABELS[inc.category || 'other']}`,
      `Occurred At: ${inc.occurredAt.replace('T', ' ')}`,
      `Severity: ${inc.severity} · Status: ${inc.status}`,
    ];
    if (pdfIncludeLocation) {
      metaLines.push(`Location: ${inc.locationLabel || 'Not specified'}`);
    }
    if (pdfIncludePeople) {
      metaLines.push(`People Involved: ${inc.peopleInvolved || 'Not specified'}`);
    }
    addWrappedBlock('1. Incident Details', metaLines);

    addWrappedBlock('2. User-Provided Description', [inc.description]);

    if (pdfIncludeNotes && inc.notes) {
      addWrappedBlock('3. Additional User Notes', [inc.notes]);
    }

    if (pdfIncludeAi && inc.aiSummary) {
      const aiLines = [
        `Organiser Source: ${
          inc.aiSummary.source === 'gemini_live'
            ? 'Gemini AI Incident Organiser'
            : 'Local Demonstration Organiser'
        }`,
        `Summary: ${inc.aiSummary.chronologicalSummary}`,
        '',
        'Sequence of Events:',
        ...inc.aiSummary.sequenceOfEvents.map((s, idx) => `${idx + 1}. ${s}`),
        '',
        'User-Reported Facts:',
        ...inc.aiSummary.reportedFacts.map((f) => `- ${f}`),
      ];
      if (inc.aiSummary.assumptionsToSeparate.length > 0) {
        aiLines.push(
          '',
          'Assumptions / Interpretations Kept Separate:',
          ...inc.aiSummary.assumptionsToSeparate.map((a) => `- ${a}`)
        );
      }
      if (inc.aiSummary.missingInformation.length > 0) {
        aiLines.push(
          '',
          'Missing Context Highlighted (Not Invented):',
          ...inc.aiSummary.missingInformation.map((m) => `- ${m}`)
        );
      }
      addWrappedBlock('4. Organised Chronological Timeline', aiLines);
    }

    if (pdfIncludeEvidence) {
      const evLines: string[] = [];
      (inc.evidenceItems || []).forEach((ev, idx) => {
        evLines.push(
          `${idx + 1}. [${ev.kind.toUpperCase()}] ${ev.label} (${new Date(ev.capturedAt).toLocaleString()})${
            ev.note ? ` — ${ev.note}` : ''
          }`
        );
      });
      if (evLines.length === 0 && inc.attachmentNames?.length) {
        inc.attachmentNames.forEach((a, idx) => evLines.push(`${idx + 1}. ${a}`));
      }
      if (evLines.length === 0) evLines.push('No supporting attachments referenced.');
      addWrappedBlock('5. Evidence Attachment References', evLines);
    }

    doc.setFontSize(8);
    if (y > 760) {
      doc.addPage();
      y = 52;
    }
    doc.text(
      'Notice: This document reflects strictly user-recorded information and is not formal legal advice.',
      margin,
      Math.min(y + 10, 790)
    );

    doc.save(`sentra-aftercare-report-${inc.id}.pdf`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Calm Sub-Navigation */}
      <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-[#8B5CF6]" />
              SENTRA Aftercare
            </h2>
            <p className="text-xs text-[#94A3B8] max-w-2xl">
              Calm post-incident documentation, AI-assisted factual timeline
              organisation, evidence preservation, and verified support
              resources. Reports stay private and are never shared automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCompanion}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 bg-[#080B16] hover:border-[#22D3EE] text-xs font-medium text-white cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#22D3EE]" />
            Talk with SENTRA AI
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#080B16] border border-white/10 w-fit">
          {(
            [
              ['document', 'Incident & AI Organiser'],
              ['evidence', 'Evidence Timeline & PDF'],
              ['guidance', 'Reporting Guidance'],
              ['directory', 'Support Directory'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                subTab === id
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'document' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Calm Documentation Form */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <FilePlus2 className="w-4 h-4 text-[#22D3EE]" />
                {editingId ? 'Edit Saved Report' : 'New Aftercare Incident Record'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-[#22D3EE] hover:underline cursor-pointer"
                >
                  New Record
                </button>
              )}
            </div>

            <div className="rounded-xl bg-[#080B16]/85 border border-white/10 p-3 flex items-start gap-2.5 text-xs text-[#94A3B8]">
              <Lock className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
              <span>
                {isDemo
                  ? 'Local Demonstration Mode: saved privately in this browser.'
                  : 'Stored privately in your owner-isolated Firestore vault. Shared with nobody unless you export it.'}
              </span>
            </div>

            {statusMessage && (
              <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-3.5 py-2.5 text-xs text-[#22C55E] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {statusMessage}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Incident Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Followed near bus stop returning from work"
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  {(Object.keys(CATEGORY_LABELS) as IncidentCategory[]).map(
                    (k) => (
                      <option key={k} value={k}>
                        {CATEGORY_LABELS[k]}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Date &amp; Time *
                </label>
                <input
                  type="datetime-local"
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

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#CBD5E1]">
                    Location (optional)
                  </label>
                  <button
                    type="button"
                    onClick={() => setLocationLabel(currentLocationLabel)}
                    className="text-[11px] text-[#22D3EE] hover:underline cursor-pointer"
                  >
                    Use current
                  </button>
                </div>
                <input
                  type="text"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="Bus stop, street, or landmark"
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  People Involved (optional)
                </label>
                <input
                  type="text"
                  value={peopleInvolved}
                  onChange={(e) => setPeopleInvolved(e.target.value)}
                  placeholder="Witnesses, venue staff, descriptions"
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Describe What Happened in Your Own Words *
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write naturally at your own pace—AI Organiser can structure sequence, facts, and missing context without inventing anything..."
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Additional Notes (optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reference numbers, cab plate, saved screenshots..."
                className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2 text-xs text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-[#080B16] hover:border-[#22D3EE] text-xs font-medium text-white cursor-pointer">
                <Paperclip className="w-3.5 h-3.5 text-[#22D3EE]" />
                Attach Photos / Documents
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf,.txt,.doc,.docx"
                  onChange={(e) => handleFileAttach(e, 'photo')}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                disabled={organising || !description.trim()}
                onClick={handleOrganiseWithAI}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
                {organising ? 'Organising...' : 'Organise with AI'}
              </button>
            </div>

            {attachmentNames.length > 0 && (
              <div className="text-xs text-[#94A3B8]">
                Attached: {attachmentNames.join(', ')}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={saving || !title.trim() || !description.trim()}
                onClick={() => handleSaveReport('draft')}
                className="py-2.5 px-4 rounded-xl border border-white/15 bg-[#080B16] hover:border-[#22D3EE] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={saving || !title.trim() || !description.trim()}
                onClick={() => handleSaveReport('open')}
                className="py-2.5 px-4 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Update Report'
                    : 'Save Incident Report'}
              </button>
            </div>
          </div>

          {/* Right: AI Incident Organiser Output + Saved Reports List */}
          <div className="lg:col-span-6 space-y-6">
            {/* AI Organised Summary Card */}
            <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#22D3EE]" />
                  AI Incident Organiser
                </h3>
                {aiSummary && (
                  <span className="text-[11px] font-mono text-[#22D3EE]">
                    {aiSummary.source === 'gemini_live'
                      ? 'Gemini AI'
                      : 'Demo Organiser'}
                  </span>
                )}
              </div>

              {organiseNotice && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
                  {organiseNotice}
                </div>
              )}

              {!aiSummary ? (
                <div className="rounded-xl bg-[#080B16]/75 border border-white/10 p-5 text-xs text-[#94A3B8] leading-relaxed space-y-2">
                  <p>
                    Enter what happened in plain language on the left and select{' '}
                    <strong className="text-white">Organise with AI</strong>.
                  </p>
                  <p>
                    SENTRA will structure the sequence of events, separate facts
                    from assumptions, and highlight missing context—without ever
                    inventing details or pressuring you to report.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="rounded-xl bg-[#080B16] border border-white/10 p-4 space-y-1.5">
                    <div className="font-semibold text-[#22D3EE]">
                      Chronological Summary
                    </div>
                    <p className="text-[#CBD5E1] leading-relaxed">
                      {aiSummary.chronologicalSummary}
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#080B16] border border-white/10 p-3.5 space-y-1.5">
                      <div className="font-semibold text-white">
                        Sequence of Events
                      </div>
                      <ol className="list-decimal list-inside space-y-1 text-[#CBD5E1]">
                        {aiSummary.sequenceOfEvents.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="rounded-xl bg-[#080B16] border border-white/10 p-3.5 space-y-1.5">
                      <div className="font-semibold text-[#22C55E]">
                        Stated Facts
                      </div>
                      <ul className="list-disc list-inside space-y-1 text-[#CBD5E1]">
                        {aiSummary.reportedFacts.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {aiSummary.assumptionsToSeparate.length > 0 && (
                    <div className="rounded-xl bg-[#080B16] border border-white/10 p-3.5 space-y-1.5">
                      <div className="font-semibold text-amber-300">
                        Assumptions / Impressions Kept Separate
                      </div>
                      <ul className="list-disc list-inside space-y-1 text-[#94A3B8]">
                        {aiSummary.assumptionsToSeparate.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {aiSummary.missingInformation.length > 0 && (
                    <div className="rounded-xl bg-[#080B16] border border-white/10 p-3.5 space-y-1.5">
                      <div className="font-semibold text-[#CBD5E1]">
                        Missing Context You May Add (If Remembered)
                      </div>
                      <ul className="list-disc list-inside space-y-1 text-[#94A3B8]">
                        {aiSummary.missingInformation.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Saved Reports & Drafts */}
            <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  Your Saved Aftercare Reports &amp; Drafts
                </h3>
                <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                  {incidents.length} total
                </span>
              </div>

              {incidents.length === 0 ? (
                <div className="rounded-xl bg-[#080B16] border border-white/10 p-5 text-xs text-[#94A3B8]">
                  No reports saved yet.
                </div>
              ) : (
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {incidents.map((inc) => (
                    <div
                      key={inc.id}
                      className="rounded-xl border border-white/10 bg-[#080B16]/85 p-4 space-y-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                            {inc.occurredAt.replace('T', ' ')} ·{' '}
                            {CATEGORY_LABELS[inc.category || 'other']} ·{' '}
                            <span
                              className={
                                inc.status === 'draft'
                                  ? 'text-amber-300'
                                  : inc.status === 'resolved'
                                    ? 'text-[#22C55E]'
                                    : 'text-[#22D3EE]'
                              }
                            >
                              {inc.status === 'draft'
                                ? 'Draft'
                                : inc.status === 'resolved'
                                  ? 'Resolved'
                                  : 'Saved'}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-white mt-0.5">
                            {inc.title}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => loadForEdit(inc)}
                            title="Edit report"
                            className="p-1.5 rounded-lg border border-white/10 text-[#CBD5E1] hover:border-[#8B5CF6] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedIncidentId(inc.id);
                              setSubTab('evidence');
                            }}
                            title="Evidence & PDF Export"
                            className="p-1.5 rounded-lg border border-white/10 text-[#22D3EE] hover:border-[#22D3EE] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteIncident(inc.id)}
                            title="Delete report"
                            className="p-1.5 rounded-lg border border-white/10 text-[#94A3B8] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-[#CBD5E1] line-clamp-2">
                        {inc.description}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'evidence' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Select Report & Attach Evidence */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Select Incident Record
              </label>
              {incidents.length === 0 ? (
                <div className="rounded-xl bg-[#080B16] border border-white/10 p-4 text-xs text-[#94A3B8]">
                  Create an incident report in the first tab to attach evidence
                  and export a PDF summary.
                </div>
              ) : (
                <select
                  value={selectedIncident?.id || ''}
                  onChange={(e) => setSelectedIncidentId(e.target.value)}
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white"
                >
                  {incidents.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.title} ({inc.status})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedIncident && (
              <>
                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="text-xs font-semibold text-white">
                    Upload Screenshots, Photos, or Documents
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-[#080B16] hover:border-[#22D3EE] text-xs text-white cursor-pointer">
                      <Paperclip className="w-3.5 h-3.5 text-[#22D3EE]" />
                      Add Screenshot / Photo
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={(e) =>
                          handleAttachFileToSelected(e, 'screenshot')
                        }
                        className="hidden"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-[#080B16] hover:border-[#8B5CF6] text-xs text-white cursor-pointer">
                      <Paperclip className="w-3.5 h-3.5 text-[#8B5CF6]" />
                      Add Document / PDF
                      <input
                        type="file"
                        multiple
                        accept=".pdf,.txt,.doc,.docx"
                        onChange={(e) =>
                          handleAttachFileToSelected(e, 'document')
                        }
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <form
                  onSubmit={handleAddEvidenceToSelected}
                  className="space-y-3 pt-3 border-t border-white/10"
                >
                  <div className="text-xs font-semibold text-white">
                    Add Timestamped Evidence Note
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={evKind}
                      onChange={(e) =>
                        setEvKind(
                          e.target.value as EvidenceTimelineItem['kind']
                        )
                      }
                      className="rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
                    >
                      <option value="screenshot">Screenshot Ref</option>
                      <option value="photo">Photo Ref</option>
                      <option value="document">Document Ref</option>
                      <option value="note">Observation Note</option>
                    </select>
                    <input
                      type="text"
                      value={evLabel}
                      onChange={(e) => setEvLabel(e.target.value)}
                      placeholder="Label (e.g., Cab receipt screenshot)"
                      className="col-span-2 rounded-xl bg-[#080B16] border border-white/10 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <input
                    type="text"
                    value={evNote}
                    onChange={(e) => setEvNote(e.target.value)}
                    placeholder="Optional detail or context..."
                    className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={!evLabel.trim()}
                    className="px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Add to Evidence Timeline
                  </button>
                </form>

                {/* Chronological Evidence Timeline */}
                <div className="space-y-2.5 pt-3 border-t border-white/10">
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#22D3EE]" />
                    Organised Evidence Timeline
                  </div>
                  {(!selectedIncident.evidenceItems ||
                    selectedIncident.evidenceItems.length === 0) &&
                  (!selectedIncident.attachmentNames ||
                    selectedIncident.attachmentNames.length === 0) ? (
                    <p className="text-xs text-[#94A3B8]">
                      No supporting materials attached to this report yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {(selectedIncident.evidenceItems || []).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <div className="text-white font-medium">
                              {item.label}
                            </div>
                            <div className="text-[#94A3B8] font-mono text-[11px] tabular-nums">
                              {item.kind} ·{' '}
                              {new Date(item.capturedAt).toLocaleString()}
                              {item.note ? ` · ${item.note}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveEvidenceItem(
                                selectedIncident,
                                item.id
                              )
                            }
                            className="text-[#94A3B8] hover:text-red-400 cursor-pointer"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right: PDF Incident Report Export with User Control */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-5">
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#22D3EE]" />
                Export Downloadable PDF Incident Report
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Choose exactly which fields to include in your downloadable PDF
                file. SENTRA never shares this report with any third party.
              </p>
            </div>

            {selectedIncident ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#080B16] border border-white/10 p-4 space-y-2.5 text-xs">
                  <div className="font-semibold text-white">
                    Include in PDF Summary:
                  </div>
                  {(
                    [
                      [
                        pdfIncludeLocation,
                        setPdfIncludeLocation,
                        'Incident Location Label',
                      ],
                      [
                        pdfIncludePeople,
                        setPdfIncludePeople,
                        'People Involved / Witnesses',
                      ],
                      [
                        pdfIncludeNotes,
                        setPdfIncludeNotes,
                        'Additional Personal Notes',
                      ],
                      [
                        pdfIncludeAi,
                        setPdfIncludeAi,
                        'Organised Chronological Summary & Facts',
                      ],
                      [
                        pdfIncludeEvidence,
                        setPdfIncludeEvidence,
                        'Evidence Attachment References & Timestamps',
                      ],
                    ] as const
                  ).map(([checked, setter, label]) => (
                    <label
                      key={label}
                      className="flex items-center gap-2.5 text-[#CBD5E1] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setter(e.target.checked)}
                        className="accent-[#8B5CF6]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleExportPdf(selectedIncident)}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#22D3EE] hover:bg-cyan-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download PDF Incident Summary
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-[#080B16] border border-white/10 p-5 text-xs text-[#94A3B8]">
                Select or create an incident report first to generate a PDF.
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'guidance' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-100">
            <Scale className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              <strong>Informational Only:</strong> The guidance below explains
              general options for preserving records and contacting official
              authorities or support services. It is not formal legal advice.
              Whether, when, and how to report is always completely your choice.
            </span>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#22D3EE]" />
                Preserving Helpful Evidence
              </h3>
              <ul className="space-y-2 text-xs text-[#CBD5E1] leading-relaxed list-disc list-inside">
                <li>
                  Save unedited screenshots showing dates, usernames, cab trip
                  IDs, or message timestamps in a secure personal folder.
                </li>
                <li>
                  Write down objective facts early (route, lighting, exact words
                  or actions observed, nearby storefronts with cameras).
                </li>
                <li>
                  Keep ride receipts, boarding passes, or digital payment logs if
                  the incident occurred during transit.
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Info className="w-4 h-4 text-[#8B5CF6]" />
                Understanding Reporting Pathways
              </h3>
              <ul className="space-y-2 text-xs text-[#CBD5E1] leading-relaxed list-disc list-inside">
                <li>
                  <strong>Immediate safety first:</strong> If there is an ongoing
                  threat, contact emergency services (112 in India / 911 in US).
                </li>
                <li>
                  <strong>Counseling &amp; support first is valid:</strong> You
                  can reach out to confidential helplines or workplace/campus
                  grievance committees before deciding on formal police filings.
                </li>
                <li>
                  <strong>Official digital &amp; police portals (India):</strong>{' '}
                  For cyber harassment, use{' '}
                  <a
                    href="https://cybercrime.gov.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#22D3EE] hover:underline"
                  >
                    cybercrime.gov.in
                  </a>{' '}
                  or helpline 1930; for formal grievances, consult state police
                  portals or NCW (
                  <a
                    href="https://www.ncw.nic.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#22D3EE] hover:underline"
                  >
                    ncw.nic.in
                  </a>
                  ).
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {subTab === 'directory' && (
        <div className="rounded-2xl border border-white/10 bg-[#101629] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Verified Emergency &amp; Support Resources
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Verified public emergency numbers, women&apos;s helplines,
                counseling services, and official legal-aid portals.
              </p>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[#080B16] border border-white/10">
              <button
                type="button"
                onClick={() => setDirectoryRegion('india')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  directoryRegion === 'india'
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                India Resources
              </button>
              <button
                type="button"
                onClick={() => setDirectoryRegion('global')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  directoryRegion === 'global'
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                US &amp; Global
              </button>
            </div>
          </div>

          {directoryRegion === 'india' ? (
            <div className="grid md:grid-cols-2 gap-4 text-xs">
              {[
                {
                  name: 'Emergency Response Support System (ERSS)',
                  category: 'Emergency Services · All-in-One Police / Fire / Medical',
                  phone: '112',
                  url: 'https://112.gov.in',
                  desc: 'Pan-India single emergency helpline for immediate police or medical response.',
                },
                {
                  name: 'Women Helpline (All India)',
                  category: "Women's Assistance · 24/7 Toll-Free",
                  phone: '181',
                  desc: '24-hour government helpline offering emergency assistance, guidance, and referral to support shelters.',
                },
                {
                  name: 'Women Police Helpline',
                  category: 'Police Assistance',
                  phone: '1091',
                  desc: 'Dedicated police helpline for women in distress across Indian states.',
                },
                {
                  name: 'National Commission for Women (NCW)',
                  category: 'Official Complaint & Support Resource',
                  phone: '7827170170',
                  url: 'https://www.ncw.nic.in',
                  desc: '24/7 NCW helpline and official online complaint portal for women.',
                },
                {
                  name: 'National Cyber Crime Reporting Portal',
                  category: 'Online Harassment & Cyber Complaints',
                  phone: '1930',
                  url: 'https://cybercrime.gov.in',
                  desc: 'Official Ministry of Home Affairs portal to report cyberstalking, harassment, or online abuse.',
                },
                {
                  name: 'NALSA Free Legal Aid Helpline',
                  category: 'Legal Aid Information',
                  phone: '15100',
                  url: 'https://nalsa.gov.in',
                  desc: 'National Legal Services Authority providing free legal aid eligibility and guidance.',
                },
                {
                  name: 'Tele-MANAS Mental Health Support',
                  category: '24/7 Government Counselling Resource',
                  phone: '14416',
                  desc: 'Toll-free confidential mental health and post-incident emotional support.',
                },
              ].map((res) => (
                <div
                  key={res.name}
                  className="rounded-xl bg-[#080B16]/85 border border-white/10 p-4 space-y-2"
                >
                  <div className="text-[11px] font-mono text-[#22D3EE]">
                    {res.category}
                  </div>
                  <div className="text-sm font-bold text-white">{res.name}</div>
                  <p className="text-[#94A3B8] leading-relaxed">{res.desc}</p>
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <a
                      href={`tel:${res.phone}`}
                      className="inline-flex items-center gap-1.5 text-white font-mono font-semibold hover:text-[#22D3EE]"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#22C55E]" />
                      Call {res.phone}
                    </a>
                    {res.url && (
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#22D3EE] hover:underline"
                      >
                        Official Website
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4 text-xs">
              {[
                {
                  name: 'Immediate Emergency Services (US / Canada)',
                  category: 'Emergency Services',
                  phone: '911',
                  desc: 'Immediate police, fire, and emergency medical dispatch.',
                },
                {
                  name: 'National Domestic Violence Hotline (US)',
                  category: '24/7 Confidential Support & Safety Planning',
                  phone: '18007997233',
                  displayPhone: '1-800-799-7233',
                  url: 'https://www.thehotline.org',
                  desc: 'Confidential crisis support, referrals, and local shelter information.',
                },
                {
                  name: 'RAINN National Sexual Assault Hotline (US)',
                  category: '24/7 Confidential Support',
                  phone: '18006564673',
                  displayPhone: '1-800-656-4673',
                  url: 'https://www.rainn.org',
                  desc: 'Confidential support from trained staff members and local counseling referrals.',
                },
                {
                  name: 'VictimConnect Resource Center (US)',
                  category: 'Victim Information & Legal Referrals',
                  phone: '18554842846',
                  displayPhone: '1-855-484-2846',
                  url: 'https://victimconnect.org',
                  desc: 'Confidential referrals for crime victims, stalking support, and legal options.',
                },
              ].map((res) => (
                <div
                  key={res.name}
                  className="rounded-xl bg-[#080B16]/85 border border-white/10 p-4 space-y-2"
                >
                  <div className="text-[11px] font-mono text-[#22D3EE]">
                    {res.category}
                  </div>
                  <div className="text-sm font-bold text-white">{res.name}</div>
                  <p className="text-[#94A3B8] leading-relaxed">{res.desc}</p>
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <a
                      href={`tel:${res.phone}`}
                      className="inline-flex items-center gap-1.5 text-white font-mono font-semibold hover:text-[#22D3EE]"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#22C55E]" />
                      Call {res.displayPhone || res.phone}
                    </a>
                    {res.url && (
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#22D3EE] hover:underline"
                      >
                        Official Website
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
