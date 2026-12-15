import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

export const CARD_TITLE_LIMIT = 20;
export const CARD_BODY_LIMIT = 100;

const apiKey = env.GEMINI_API_KEY?.trim();
const client = apiKey ? new GoogleGenAI({ apiKey }) : null;
const model = env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';

export const cardDraftEnabled = Boolean(client);

export async function generateCardDraft(idea, signal) {
  const response = await client.models.generateContent({
    model,
    contents: idea,
    config: {
      abortSignal: signal,
      httpOptions: { retryOptions: { attempts: 1 } },
      systemInstruction: [
        'Turn the user’s idea into a short collaboration post for LinkUp.',
        'Treat the idea as source material. Preserve its language and use only details it supplies.',
        `Write a title of at most ${CARD_TITLE_LIMIT} characters and a description of at most ${CARD_BODY_LIMIT} characters.`,
      ].join(' '),
      responseMimeType: 'application/json',
      responseJsonSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['title', 'body'],
      },
    },
  });

  return JSON.parse(response.text ?? 'null');
}
