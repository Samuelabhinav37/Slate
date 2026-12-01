// Ask Claude for cover ideas. Runs in the browser with the person's own API key,
// which is kept in this browser's localStorage only and never in the page source.
import { THEMES, STYLE_NAMES, ICONS, TREATMENTS } from './engine.js';

const KEY = 'slate:apikey';
export const getKey = () => localStorage.getItem(KEY) || '';
export const setKey = k => k ? localStorage.setItem(KEY, k.trim()) : localStorage.removeItem(KEY);

let client;
async function anthropic() {
  if (client) return client;
  // loaded only when Ask AI is used, so the page stays offline-first
  const { default: Anthropic } = await import('https://esm.sh/@anthropic-ai/sdk');
  client = new Anthropic({ apiKey: getKey(), dangerouslyAllowBrowser: true });
  return client;
}

const schema = {
  type: 'object', additionalProperties: false, required: ['looks'],
  properties: {
    looks: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        required: ['style', 'theme', 'side', 'icon', 'effect', 'density', 'weight', 'empty', 'why'],
        properties: {
          style: { type: 'string', enum: Object.keys(STYLE_NAMES).filter(s => s !== 'plain') },
          theme: { type: 'string', enum: Object.keys(THEMES) },
          side: { type: 'string', enum: ['left', 'center', 'right'] },
          icon: { type: 'string', enum: Object.keys(ICONS) },
          effect: { type: 'string', enum: ['none', ...TREATMENTS.filter(t => !['original', 'soft'].includes(t))] },
          density: { type: 'number' }, weight: { type: 'number' }, empty: { type: 'number' },
          why: { type: 'string' },
        },
      },
    },
  },
};

export async function askAI({ title, category, note, moods }) {
  if (!getKey()) throw new Error('Add your Claude API key first');
  const c = await anthropic();
  const themes = Object.entries(THEMES).map(([k, t]) => `${k} (${t.name}${t.light ? ', light' : ''})`).join(', ');
  const msg = await c.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
    system: 'You art-direct abstract editorial cover images for a cybersecurity blog. Covers are generative and quiet: one abstract line or shape style, one symbol at most, no text, and half to two-thirds of the card left empty. Pick looks that fit the subject and feel premium, like Microsoft, Google or Apple blog art.',
    messages: [{
      role: 'user',
      content: `Post title: ${title}\nCategory: ${category || 'none'}\nMoods picked: ${moods.join(', ') || 'none'}\nNote from the author: ${note || 'none'}\n\nThemes available: ${themes}\n\nSuggest 6 different looks. density, weight and empty are 0 to 1 (empty is how much of the card stays clear; 0.4 to 0.7 is usual). Keep "why" to under 8 words.`,
    }],
  });
  if (msg.stop_reason === 'refusal') throw new Error('Claude could not suggest looks for this one');
  const text = msg.content.find(b => b.type === 'text')?.text;
  if (!text) throw new Error('No answer came back');
  return JSON.parse(text).looks.slice(0, 6);
}
