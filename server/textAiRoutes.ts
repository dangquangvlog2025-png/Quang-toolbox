import { Router, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { createRateLimiter } from './ssrfGuard.ts';

type TextAssistTask =
  | 'summarize'
  | 'generate-paragraph'
  | 'rewrite'
  | 'expand'
  | 'simplify'
  | 'grammar-check';

const checkTextAiRate = createRateLimiter(20, 60_000);
const MAX_INPUT_CHARS = 20_000;

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sanitizeShort(val: unknown, fallback: string, maxLen = 80): string {
  if (typeof val !== 'string') return fallback;
  const clean = val.trim().slice(0, maxLen);
  return clean || fallback;
}

export function createTextRouter(): Router {
  const router = Router();

  router.get('/ai-status', (_req: Request, res: Response) => {
    const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
    res.json({
      configured,
      model: 'gemini-helium',
      retention: 'stateless (store: false)',
    });
  });

  router.post('/ai-assist', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkTextAiRate(ip)) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait a moment before sending more writing assistant requests.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'AI Writing service is not configured on the server (GEMINI_API_KEY missing).',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const task = body.task as TextAssistTask;
    const allowedTasks: TextAssistTask[] = [
      'summarize',
      'generate-paragraph',
      'rewrite',
      'expand',
      'simplify',
      'grammar-check',
    ];

    if (!allowedTasks.includes(task)) {
      res.status(400).json({ error: 'Unsupported writing assistant task.' });
      return;
    }

    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Input text or topic is required.' });
      return;
    }
    if (rawText.length > MAX_INPUT_CHARS) {
      res.status(400).json({
        error: `Input exceeds maximum length of ${MAX_INPUT_CHARS.toLocaleString()} characters.`,
      });
      return;
    }

    const options = (body.options && typeof body.options === 'object'
      ? body.options
      : {}) as Record<string, unknown>;

    const lang = sanitizeShort(options.language, 'Same language as input', 40);

    try {
      if (task === 'grammar-check') {
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: `Analyze the following text for spelling, grammar, and punctuation issues. Return structured JSON with correctedText and a list of individual issues.\n\nText:\n${rawText}`,
          system_instruction:
            `You are a precise copy editor. Identify genuine spelling, grammar, punctuation, and agreement issues in the provided text. Preserve the author's meaning and language (${lang}). Do not invent issues if none exist; return an empty issues array when the text is clean.`,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                correctedText: { type: 'string' },
                summary: { type: 'string' },
                issues: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      original: { type: 'string' },
                      suggestion: { type: 'string' },
                      category: { type: 'string' },
                      explanation: { type: 'string' },
                    },
                    required: ['original', 'suggestion', 'category', 'explanation'],
                  },
                },
              },
              required: ['correctedText', 'summary', 'issues'],
            },
          },
        });

        const rawJson = interaction.output_text ?? '';
        if (!rawJson) {
          res.status(502).json({ error: 'AI service returned an empty response.' });
          return;
        }
        try {
          const parsed = JSON.parse(rawJson);
          res.json({
            task,
            result: parsed,
            model: 'gemini-helium',
          });
          return;
        } catch {
          res.json({
            task,
            result: {
              correctedText: rawText,
              summary: 'Grammar review output returned plain text.',
              issues: [],
              rawText: rawJson,
            },
            model: 'gemini-helium',
          });
          return;
        }
      }

      let systemInstruction = '';
      let prompt = '';

      if (task === 'summarize') {
        const format = sanitizeShort(options.format, 'paragraph');
        const length = sanitizeShort(options.length, 'medium');
        systemInstruction =
          `You summarize user-supplied text faithfully without adding facts, statistics, or external claims not present in the source text. Write in ${lang}.`;
        prompt = `Summarize the text below.\nFormat: ${format === 'bullets' ? 'concise bullet points starting with "- "' : 'coherent prose paragraph(s)'}.\nTarget length: ${length}.\n\nSource text:\n${rawText}`;
      } else if (task === 'generate-paragraph') {
        const tone = sanitizeShort(options.tone, 'clear and informative');
        const audience = sanitizeShort(options.audience, 'general readers');
        const count = Math.min(4, Math.max(1, Number(options.paragraphs) || 1));
        const length = sanitizeShort(options.length, 'medium');
        systemInstruction =
          `You draft well-structured prose paragraphs in ${lang}. Do not fabricate fake citations or invented statistical studies; keep claims general and grounded in the user's topic.`;
        prompt = `Write ${count} cohesive paragraph(s) of ${length} length.\nTopic / Key points: ${rawText}\nTone: ${tone}\nAudience: ${audience}\nReturn only the paragraph text.`;
      } else if (task === 'rewrite') {
        const tone = sanitizeShort(options.tone, 'professional');
        systemInstruction =
          `You rewrite user text cleanly in ${lang} while preserving the original meaning and facts. Do not add invented details.`;
        prompt = `Rewrite the following text in a ${tone} tone. Keep the core meaning intact and return only the rewritten text.\n\nText:\n${rawText}`;
      } else if (task === 'expand') {
        const depth = sanitizeShort(options.depth, 'moderate');
        const tone = sanitizeShort(options.tone, 'clear and informative');
        systemInstruction =
          `You expand short outlines or drafts into clearer, fuller explanations in ${lang}. Clarify and elaborate only on ideas implied by the input—never invent fake statistics, dates, or quotes.`;
        prompt = `Expand the text below with ${depth} detail in a ${tone} tone.\n\nDraft:\n${rawText}`;
      } else if (task === 'simplify') {
        const level = sanitizeShort(options.level, 'plain language');
        systemInstruction =
          `You simplify complex text into clear, easy-to-read ${lang} without losing key facts.`;
        prompt = `Simplify the text below for a ${level} reading level. Use shorter sentences and everyday words while keeping all key information accurate. Return only the simplified text.\n\nText:\n${rawText}`;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const output = interaction.output_text?.trim() ?? '';
      if (!output) {
        res.status(502).json({ error: 'AI service returned an empty response.' });
        return;
      }

      res.json({
        task,
        output,
        model: 'gemini-helium',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI request failed.';
      res.status(502).json({ error: `Writing assistant error: ${msg}` });
    }
  });

  return router;
}
