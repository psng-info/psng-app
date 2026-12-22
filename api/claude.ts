/**
 * „Mit Claude verarbeiten“ (v2). Vercel Function, Node-Runtime, Web-Standard-Handler.
 *
 * Ablauf: Google-Token prüfen (tokeninfo) → E-Mail im Tab Zugang suchen (mit dem Token der Person
 * gelesen) → Tageslimit → Anfrage bereinigen (Sheet-Daten ohne Kontaktdaten) → Anthropic Messages API (offizielles SDK)
 * mit strukturierter Ausgabe → geprüften Plan zurückgeben. Geschrieben wird hier nie.
 *
 * Umgebungsvariablen (nur bei Vercel, nie im Repo):
 *   ANTHROPIC_API_KEY  Pflicht, als „Sensitive“ anlegen
 *   GOOGLE_CLIENT_ID   Pflicht, dieselbe öffentliche Client ID wie im Browser
 *   AI_DAILY_LIMIT     optional, Anfragen pro Person und Tag (Standard 20, „Gründlich“ zählt 3)
 *   AI_ALLOWED_EMAILS  optional, kommagetrennte E-Mail-Adressen; leer = ganzes Kernteam laut Zugang
 * Es werden weder Eingaben noch Antworten geloggt.
 */
import Anthropic from '@anthropic-ai/sdk';
import {
  AI_MODELS,
  PLAN_SCHEMA,
  SYSTEM_PROMPT,
  LIMITS,
  buildUserPrompt,
  parsePlan,
  sanitizeRequest,
  type AiRequest,
} from '../src/domain/ai/plan.js';

/** Eigenes Zugang-Sheet (siehe `SHEET_IDS.access`). Ein Test hält das gleich zu `SHEET_IDS.access`. */
export const ZUGANG_SHEET_ID = '1pinRvu613TWJ-8xaB-s5KUSWXOUCpE_MaVl5tsXOLpk';
const TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo';

const json = (status: number, body: Record<string, unknown>): Response =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (status: number, error: string, message: string): Response =>
  json(status, { ok: false, error, message });

// --- Tageslimit (best effort) ------------------------------------------------
// Serverless-Instanzen teilen keinen Speicher: Dieser Zähler gilt pro warmer Instanz und wird bei
// Kaltstart zurückgesetzt. Er bremst Dauerklicken, ist aber KEINE harte Grenze. Die harte Grenze ist
// das Ausgabenlimit in der Claude Console (siehe docs/decisions/0010-ki-function.md).
const used = new Map<string, number>();

function takeQuota(email: string, weight: number, now = new Date()): boolean {
  const day = now.toISOString().slice(0, 10);
  for (const k of used.keys()) if (!k.endsWith(day)) used.delete(k);
  const limit = Math.max(1, Number(process.env['AI_DAILY_LIMIT']) || 20);
  const key = `${email}|${day}`;
  const n = used.get(key) ?? 0;
  if (n + weight > limit) return false;
  used.set(key, n + weight);
  return true;
}

// --- Google ---------------------------------------------------------------------

interface TokenInfo {
  aud?: string;
  email?: string;
  email_verified?: string | boolean;
  scope?: string;
}

/** Prüft das Token bei Google (POST, damit es nicht in einer URL landet). Gibt die E-Mail zurück oder null. */
async function verifyToken(token: string, clientId: string): Promise<string | null> {
  const res = await fetch(TOKENINFO_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ access_token: token }),
  });
  if (!res.ok) return null;
  const info = (await res.json()) as TokenInfo;
  const verified = info.email_verified === true || info.email_verified === 'true';
  if (!verified || !info.email || info.aud !== clientId) return null;
  if (!(info.scope ?? '').split(' ').some((s) => s.endsWith('/auth/spreadsheets'))) return null;
  return info.email.trim().toLowerCase();
}

const APP_ROLES = ['kern', 'hr', 'admin', 'koordination', 'bpsa'];

/**
 * Rollen der Person laut Tab Zugang (mit deren eigenem Token gelesen, also nur wer das Sheet sehen darf).
 * Wie in der App (`src/data/repos/access.ts`): Zeilen mit gleichem Namen sind eine Person, ohne gültige Rolle gilt
 * `kern`. null = nicht auf der Liste.
 */
async function rolesOf(token: string, email: string): Promise<Set<string> | null> {
  const range = encodeURIComponent('Zugang!A1:Z200');
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${ZUGANG_SHEET_ID}/values/${range}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) return null;
  const values = ((await res.json()) as { values?: string[][] }).values ?? [];
  const head = (values[0] ?? []).map((h) => String(h).trim());
  const cell = (row: string[], col: string): string => {
    const i = head.indexOf(col);
    return i < 0
      ? ''
      : String(row[i] ?? '')
          .trim()
          .toLowerCase();
  };
  const rows = values.slice(1);
  const mine = rows.filter((r) => cell(r, 'E-Mail') === email);
  if (!mine.length) return null;
  const names = new Set(mine.map((r) => cell(r, 'Name')).filter(Boolean));
  const roles = rows
    .filter((r) => mine.includes(r) || names.has(cell(r, 'Name')))
    .flatMap((r) => cell(r, 'Rollen').split(/[\s,;]+/))
    .filter((r) => APP_ROLES.includes(r));
  return new Set(roles.length ? roles : ['kern']);
}

function isAllowedEmail(email: string): boolean {
  const raw = process.env['AI_ALLOWED_EMAILS']?.trim();
  if (!raw) return true;
  const allowed = raw
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.length === 0 || allowed.includes(email);
}

// --- Anthropic ------------------------------------------------------------------

function askClaude(req: AiRequest, apiKey: string): Promise<Anthropic.Message> {
  // Keine Wiederholungen: die Function darf 60 Sekunden laufen, die Person kann selbst nochmal klicken.
  // Log aus, damit nie Inhalte in den Vercel-Logs landen.
  const client = new Anthropic({
    baseURL: 'https://api.anthropic.com',
    apiKey,
    maxRetries: 0,
    timeout: 50_000,
    logLevel: 'off',
  });
  return client.messages.create({
    model: AI_MODELS[req.mode],
    max_tokens: 8000,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: buildUserPrompt(req) }],
    output_config: {
      effort: req.mode === 'thorough' ? 'medium' : 'low',
      format: { type: 'json_schema', schema: PLAN_SCHEMA },
    },
  });
}

// --- Handler --------------------------------------------------------------------

export async function POST(request: Request): Promise<Response> {
  const apiKey = process.env['ANTHROPIC_API_KEY'];
  const clientId = process.env['GOOGLE_CLIENT_ID'];
  if (!apiKey || !clientId)
    return fail(503, 'not_configured', 'Claude ist noch nicht eingerichtet.');

  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return fail(401, 'unauthenticated', 'Bitte neu anmelden.');

  let email: string | null;
  try {
    email = await verifyToken(token, clientId);
  } catch {
    return fail(502, 'auth_unavailable', 'Anmeldung konnte nicht geprüft werden. Später nochmal.');
  }
  if (!email) return fail(401, 'unauthenticated', 'Bitte neu anmelden.');

  let roles: Set<string> | null;
  try {
    roles = await rolesOf(token, email);
  } catch {
    return fail(502, 'access_unavailable', 'Zugangsliste nicht lesbar. Später nochmal.');
  }
  if (!roles) return fail(403, 'forbidden', 'Dieses Konto steht nicht auf der Zugangsliste.');
  if (![...roles].some((r) => r !== 'bpsa')) return fail(403, 'forbidden', 'Nur für das Kernteam.');
  if (!isAllowedEmail(email)) {
    return fail(403, 'forbidden', 'KI-Funktionen sind für dieses Konto noch nicht freigeschaltet.');
  }

  const raw = await request.text();
  if (raw.length > LIMITS.bodyChars)
    return fail(413, 'too_large', 'Zu viel auf einmal vorgemerkt.');
  let req: AiRequest;
  try {
    req = sanitizeRequest(JSON.parse(raw));
  } catch (e) {
    // Meldungen von JSON.parse können Teile der Eingabe enthalten, darum nur eigene Texte zeigen.
    const own = e instanceof Error && !(e instanceof SyntaxError);
    return fail(400, 'bad_request', own ? e.message : 'Anfrage unlesbar.');
  }
  if ((req.people.length > 0 || req.context.openPeople.length > 0) && !roles.has('hr')) {
    return fail(403, 'forbidden', 'Personen aus dem HR-Sheet sind nur für die Rolle HR.');
  }

  if (!takeQuota(email, req.mode === 'thorough' ? 3 : 1)) {
    return fail(429, 'rate_limited', 'Tageslimit erreicht. Morgen wieder, oder Lennert fragen.');
  }

  try {
    const msg = await askClaude(req, apiKey);
    if (msg.stop_reason === 'refusal') {
      return fail(502, 'refused', 'Claude hat die Anfrage abgelehnt. Anders formulieren.');
    }
    if (msg.stop_reason === 'max_tokens') {
      return fail(502, 'too_long', 'Die Antwort wurde zu lang. Weniger auf einmal verarbeiten.');
    }
    // Sonnet 5.6 meldet so eine Antwort, die nicht zum Schema passt. Das SDK kennt den Wert noch nicht.
    if ((msg.stop_reason as string) === 'schema_enforcement_failed') {
      return fail(
        502,
        'invalid_json',
        'Claude hat keine verwertbare Antwort geliefert. Nochmal versuchen.',
      );
    }
    const text = msg.content.find((b) => b.type === 'text')?.text ?? '';
    let parsed: unknown;
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      return fail(
        502,
        'invalid_json',
        'Claude hat keine verwertbare Antwort geliefert. Nochmal versuchen.',
      );
    }
    return json(200, {
      ok: true,
      plan: parsePlan(parsed),
      model: AI_MODELS[req.mode],
      usage: { input: msg.usage.input_tokens, output: msg.usage.output_tokens },
    });
  } catch (e) {
    const status: unknown = e instanceof Anthropic.APIError ? e.status : undefined;
    if (status === 429 || status === 529) {
      return fail(503, 'busy', 'Claude ist gerade ausgelastet. Gleich nochmal versuchen.');
    }
    return fail(502, 'upstream', 'Claude ist gerade nicht erreichbar.');
  }
}

/** Nur für Tests. */
export const _internal = { used };
