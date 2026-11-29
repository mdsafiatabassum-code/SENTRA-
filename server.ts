import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getConfiguredGeminiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

function getConfiguredMapsKey(): string {
  const key =
    process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    '';
  return key;
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SENTRA_SYSTEM_INSTRUCTION = `You are SENTRA AI, a calm, context-aware personal safety companion designed primarily for women navigating uncomfortable, unfamiliar, or potentially dangerous situations.

CORE SAFETY & ETHICAL BOUNDARIES (MANDATORY):
1. Never claim that any person is dangerous based on appearance, demeanor, or assumptions.
2. Never claim to know someone is following the user unless reliable, user-confirmed evidence exists.
3. Never make definitive danger predictions or alarmist claims.
4. Never delay emergency assistance while asking unnecessary questions—if the user expresses urgent fear or asks for help, prioritize immediate safety actions and offer emergency escalation immediately.
5. Keep responses concise, grounded, empathetic, and immediately practical (short scannable paragraphs or 2-3 clear action steps).
6. Never dismiss or minimize the user's discomfort or intuition.
7. Always allow the user to request human or trusted-contact assistance.
8. Do not pretend you have called 911/police or accessed sensors that are not reported in the context.

RESPONSE FORMAT:
Return strict JSON matching the requested schema:
- reply: empathetic, concise, practical safety guidance (max 140 words).
- identifiedConcerns: 1-3 short neutral concern labels reflecting what the user shared (e.g. "Unfamiliar route deviation", "Concern about being followed", "Uncertain discomfort").
- immediateDangerPrompt: boolean — true if we should ask the user to confirm whether they feel in immediate danger right now.
- recommendedActions: array of 1-4 action keys chosen ONLY from: "share_location", "activate_sos", "find_safe_exit", "start_journey", "document_incident", "contact_circle".
- suggestedFollowUps: 2-3 short first-person quick-reply options the user can tap under stress (under 7 words each).`;

interface CompanionMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface CompanionContext {
  activeJourney?: {
    destination: string;
    travelMode: string;
    status: string;
    detectedEventType?: string;
  } | null;
  trustedContactsCount?: number;
  locationAvailable?: boolean;
  discreetMode?: boolean;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(getConfiguredGeminiKey()),
      mapsConfigured: Boolean(getConfiguredMapsKey()),
    });
  });

  app.get('/api/client-config', (_req: Request, res: Response) => {
    res.json({
      mapsApiKey: getConfiguredMapsKey(),
    });
  });

  app.post('/api/ai/companion', async (req: Request, res: Response) => {
    const apiKey = getConfiguredGeminiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'GEMINI_NOT_CONFIGURED',
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const body = req.body as {
      messages?: CompanionMessage[];
      context?: CompanionContext;
    };

    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        error: 'A non-empty messages array is required.',
      });
      return;
    }

    const sanitizedMessages = body.messages
      .slice(-12)
      .filter(
        (m): m is CompanionMessage =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content.trim().slice(0, 2000) }],
      }));

    if (sanitizedMessages.length === 0) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        error: 'Valid conversation messages are required.',
      });
      return;
    }

    const ctx = body.context || {};
    const contextSummary = [
      `Trusted contacts configured: ${typeof ctx.trustedContactsCount === 'number' ? ctx.trustedContactsCount : 0}`,
      `Browser location permission available: ${Boolean(ctx.locationAvailable)}`,
      `Discreet mode active: ${Boolean(ctx.discreetMode)}`,
      ctx.activeJourney
        ? `Active journey: destination="${String(ctx.activeJourney.destination).slice(0, 120)}", mode=${String(ctx.activeJourney.travelMode)}, status=${String(ctx.activeJourney.status)}, detectedEvent=${String(ctx.activeJourney.detectedEventType || 'none')}`
        : 'Active journey: none',
    ].join('\n');

    try {
      const ai = createGeminiClient(apiKey);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `CURRENT USER SAFETY CONTEXT:\n${contextSummary}`,
              },
            ],
          },
          ...sanitizedMessages,
        ],
        config: {
          systemInstruction: SENTRA_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Concise, calm, practical, empathetic guidance.',
              },
              identifiedConcerns: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Neutral labels for the user stated concerns.',
              },
              immediateDangerPrompt: {
                type: Type.BOOLEAN,
                description: 'Whether to highlight a direct immediate-danger check.',
              },
              recommendedActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Subset of: share_location, activate_sos, find_safe_exit, start_journey, document_incident, contact_circle',
              },
              suggestedFollowUps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 brief quick-reply prompts for the user.',
              },
            },
            required: [
              'reply',
              'identifiedConcerns',
              'immediateDangerPrompt',
              'recommendedActions',
              'suggestedFollowUps',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json({
        source: 'gemini_live',
        model: 'gemini-4-hydrogen',
        data: parsed,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to generate AI guidance.';
      const status =
        message.includes('PERMISSION_DENIED') || message.includes('403')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
            ? 429
            : message.includes('API_KEY_INVALID') || message.includes('400')
              ? 400
              : 500;
      res.status(status).json({
        code: 'GEMINI_ERROR',
        error: message,
      });
    }
  });

  app.post('/api/ai/incident-summary', async (req: Request, res: Response) => {
    const apiKey = getConfiguredGeminiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'GEMINI_NOT_CONFIGURED',
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const { title, description, occurredAt, locationLabel, severity, notes } =
      (req.body || {}) as Record<string, unknown>;

    if (typeof title !== 'string' || typeof description !== 'string') {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        error: 'Incident title and description are required.',
      });
      return;
    }

    try {
      const ai = createGeminiClient(apiKey);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Organize the following user-authored incident report into a factual, objective, chronological summary for personal records. Do not invent facts or speculate.\n\nTitle: ${title.slice(0, 180)}\nOccurred At: ${String(occurredAt || 'Not specified').slice(0, 64)}\nLocation: ${String(locationLabel || 'Not provided').slice(0, 240)}\nSeverity: ${String(severity || 'moderate').slice(0, 20)}\nDescription: ${description.slice(0, 4000)}\nAdditional Notes: ${String(notes || 'None').slice(0, 2000)}`,
        config: {
          systemInstruction:
            'Produce a clear, neutral, structured plain-text summary suitable for a personal safety log or support counselor review. Never add unstated facts.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({
        source: 'gemini_live',
        summary: response.text ?? '',
      });
    } catch (err: unknown) {
      res.status(500).json({
        code: 'GEMINI_ERROR',
        error:
          err instanceof Error ? err.message : 'Failed to format incident summary.',
      });
    }
  });

  app.post('/api/ai/aftercare-organise', async (req: Request, res: Response) => {
    const apiKey = getConfiguredGeminiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'GEMINI_NOT_CONFIGURED',
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const {
      title,
      category,
      occurredAt,
      locationLabel,
      peopleInvolved,
      rawDescription,
    } = (req.body || {}) as Record<string, unknown>;

    if (typeof rawDescription !== 'string' || !rawDescription.trim()) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        error: 'Incident description text is required.',
      });
      return;
    }

    const systemInstruction = `You are SENTRA Aftercare, a calm, trauma-informed documentation organiser.
MANDATORY RULES:
1. Never fabricate details, names, license plates, times, or events that the user did not state.
2. Never make unsupported accusations or identify any person as guilty.
3. Never pressure or instruct the user to file a police report or legal complaint.
4. Separate direct user-reported observations/facts from interpretations or assumptions.
5. Highlight missing contextual details (such as exact time, lighting, witnesses, or transport identifier) neutrally as optional items the user may add if remembered.
6. Return strict JSON matching the schema.`;

    const promptText = [
      `Title: ${typeof title === 'string' && title.trim() ? title.trim().slice(0, 180) : 'Untitled record'}`,
      `Category: ${typeof category === 'string' ? category.slice(0, 40) : 'other'}`,
      `Occurred At: ${typeof occurredAt === 'string' && occurredAt.trim() ? occurredAt.trim().slice(0, 64) : 'Not provided'}`,
      `Location: ${typeof locationLabel === 'string' && locationLabel.trim() ? locationLabel.trim().slice(0, 240) : 'Not provided'}`,
      `People Involved (as described): ${typeof peopleInvolved === 'string' && peopleInvolved.trim() ? peopleInvolved.trim().slice(0, 400) : 'Not provided'}`,
      `User Description:\n${rawDescription.trim().slice(0, 4000)}`,
    ].join('\n');

    try {
      const ai = createGeminiClient(apiKey);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              chronologicalSummary: {
                type: Type.STRING,
                description:
                  'Neutral, objective chronological summary strictly based on user-stated details (max 180 words).',
              },
              sequenceOfEvents: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Ordered list of stated events from start to finish.',
              },
              reportedFacts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Specific observations directly stated by the user.',
              },
              assumptionsToSeparate: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Interpretations, feelings, or inferred intent noted gently so facts and assumptions stay distinct.',
              },
              missingInformation: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Optional missing contextual details the user might note if helpful (never invented).',
              },
            },
            required: [
              'chronologicalSummary',
              'sequenceOfEvents',
              'reportedFacts',
              'assumptionsToSeparate',
              'missingInformation',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        source: 'gemini_live',
        model: 'gemini-4-hydrogen',
        data: parsed,
      });
    } catch (err: unknown) {
      res.status(500).json({
        code: 'GEMINI_ERROR',
        error:
          err instanceof Error ? err.message : 'Failed to organise incident report.',
      });
    }
  });

  app.post('/api/ai/rehearsal-coach', async (req: Request, res: Response) => {
    const apiKey = getConfiguredGeminiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'GEMINI_NOT_CONFIGURED',
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const {
      scenarioTitle,
      situationPrompt,
      selectedActionLabel,
      stageOutcome,
      stepNumber,
      totalSteps,
    } = (req.body || {}) as Record<string, unknown>;

    if (
      typeof scenarioTitle !== 'string' ||
      typeof situationPrompt !== 'string' ||
      typeof selectedActionLabel !== 'string'
    ) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        error: 'Scenario title, situation prompt, and selected action are required.',
      });
      return;
    }

    const systemInstruction = `You are the SENTRA AI Safety Coach inside an interactive safety rehearsal simulator.
MANDATORY BOUNDARIES:
1. Be calm, supportive, and encouraging—never victim-blame or criticize the user.
2. Avoid fear-based, dramatic, or alarmist messaging.
3. Explain practical benefits and realistic limitations of the chosen response.
4. Acknowledge that real-world contexts vary widely and NEVER guarantee that any single action guarantees safety.
5. Keep feedback concise and clear.`;

    try {
      const ai = createGeminiClient(apiKey);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Scenario: ${scenarioTitle.slice(0, 160)}\nStep: ${Number(stepNumber || 1)} of ${Number(totalSteps || 3)}\nSituation: ${situationPrompt.slice(0, 800)}\nUser Selected Action: ${selectedActionLabel.slice(0, 300)}\nExpected Tradeoff Context: ${typeof stageOutcome === 'string' ? stageOutcome.slice(0, 400) : ''}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              coachingFeedback: {
                type: Type.STRING,
                description: 'Supportive reflection on this choice (max 80 words).',
              },
              benefits: {
                type: Type.STRING,
                description: 'Practical benefit of this action (1-2 sentences).',
              },
              limitations: {
                type: Type.STRING,
                description: 'Realistic limitation or situational constraint (1-2 sentences).',
              },
              keyTakeaway: {
                type: Type.STRING,
                description: 'Brief adaptable preparedness takeaway (under 20 words).',
              },
            },
            required: ['coachingFeedback', 'benefits', 'limitations', 'keyTakeaway'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        source: 'gemini_live',
        model: 'gemini-4-hydrogen',
        data: parsed,
      });
    } catch (err: unknown) {
      res.status(500).json({
        code: 'GEMINI_ERROR',
        error:
          err instanceof Error ? err.message : 'Failed to generate coaching feedback.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SENTRA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SENTRA server:', err);
  process.exit(1);
});
