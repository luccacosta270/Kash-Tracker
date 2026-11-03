import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';

const Body = z.object({
  token: z.string().min(20).max(200),
  amount: z.union([z.number(), z.string()]).transform((v) => Number(String(v).replace(/[^0-9.\-]/g, ''))),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().max(200).optional().default(''),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const { token, amount, category, description, date } = parsed.data;
  if (!Number.isFinite(amount) || amount <= 0) return json({ error: 'Amount must be a positive number' }, 400);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const { data: tok } = await admin.from('shortcut_tokens').select('user_id').eq('token', token).maybeSingle();
  if (!tok) return json({ error: 'Invalid token' }, 401);
  const userId = tok.user_id;

  const { data: cats, error: catErr } = await admin
    .from('categories').select('local_id, name').eq('user_id', userId);
  if (catErr) return json({ error: 'Could not load categories' }, 500);

  const wanted = category.toLowerCase();
  const cat = (cats || []).find((c) => c.name.toLowerCase() === wanted)
    || (cats || []).find((c) => c.name.toLowerCase().includes(wanted) || wanted.includes(c.name.toLowerCase()));
  if (!cat) {
    return json({ error: `Category "${category}" not found. Options: ${(cats || []).map((c) => c.name).join(', ')}` }, 400);
  }

  // Default to today in New York time unless a date is given
  const today = date || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

  const { error: insErr } = await admin.from('transactions').insert({
    user_id: userId,
    local_id: `sc-${crypto.randomUUID()}`,
    date: today,
    category_local_id: cat.local_id,
    description: description || 'Quick expense',
    amount: Math.round(amount * 100) / 100,
    type: 'expense',
  });
  if (insErr) return json({ error: 'Could not save expense' }, 500);

  return json({ ok: true, message: `Saved $${amount.toFixed(2)} to ${cat.name}` });
});
