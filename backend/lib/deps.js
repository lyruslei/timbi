// Builds the real store and AI caller from env vars. Cached per warm function instance.
// The Anthropic SDK is loaded only when the AI is first called, so routes that just read
// the database (today, streak, goals…) start faster.
import { createClient } from '@supabase/supabase-js';
import { createStore } from './store.js';
import { askClaude, askGrams, CLIENT_OPTIONS } from './claude.js';

let cached;

export function deps(env = process.env) {
  if (cached) return cached;
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const model = env.CLAUDE_MODEL || undefined;
  let client;
  const getClient = async () => {
    if (!client) {
      const { default: Anthropic } = await import('@anthropic-ai/sdk');
      client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, ...CLIENT_OPTIONS });
    }
    return client;
  };
  cached = {
    store: createStore(supabase),
    ai: async (args) => askClaude(args, { client: await getClient(), model }),
    guessGrams: async (foods) => askGrams(foods, { client: await getClient(), model }),
  };
  return cached;
}
