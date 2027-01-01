import { useEffect, useState } from 'react';
import { ChevronDown, Copy, Smartphone, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Category } from '@/lib/types';

const ENDPOINT = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/quick-expense`;

function newToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export default function QuickExpenseShortcut({ categories }: { categories: Category[] }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !user || token) return;
    supabase.from('shortcut_tokens' as any).select('token').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => setToken((data as any)?.token ?? null));
  }, [open, user, token]);

  const generate = async () => {
    if (!user) return;
    if (token && !confirm('Make a new key? Your old Shortcut will stop working until you update it.')) return;
    setBusy(true);
    const t = newToken();
    const { error } = await supabase.from('shortcut_tokens' as any)
      .upsert({ user_id: user.id, token: t }, { onConflict: 'user_id' });
    setBusy(false);
    if (error) {
      toast.error("Couldn't create key");
      return;
    }
    setToken(t);
    toast.success('Shortcut key ready 🐱');
  };

  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => toast.success(`${label} copied`));
  };

  return (
    <div className="rounded-3xl bg-card p-4 shadow-card">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-sm font-semibold text-card-foreground touch-target">
        <span className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-primary" /> iPhone Quick Expense</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="mt-4 space-y-4 text-sm text-card-foreground">
          <p className="text-muted-foreground">Double-tap the back of your iPhone to log an expense without opening the app.</p>

          {!token ? (
            <button onClick={generate} disabled={busy} className="w-full rounded-2xl bg-primary py-3 font-semibold text-primary-foreground touch-target">
              Create my Shortcut key
            </button>
          ) : (
            <div className="space-y-2">
              <CopyRow label="Web address" value={ENDPOINT} onCopy={copy} />
              <CopyRow label="Your key (keep private)" value={token} onCopy={copy} />
              <button onClick={generate} disabled={busy} className="flex items-center gap-1 text-xs text-muted-foreground">
                <RefreshCw className="h-3 w-3" /> Make a new key
              </button>
            </div>
          )}

          <div className="rounded-2xl bg-muted p-4 space-y-2">
            <p className="font-semibold">Set up in the Shortcuts app</p>
            <ol className="list-decimal pl-5 space-y-1.5 text-muted-foreground">
              <li>Open <b>Shortcuts</b> → tap <b>+</b> → name it “Add Expense”.</li>
              <li>Add <b>Ask for Input</b> → type <b>Number</b> → prompt “Amount?”.</li>
              <li>Add <b>Choose from Menu</b> with these options: {categories.map(c => c.name).join(', ') || 'your categories'}. In each option add a <b>Text</b> action with that category name.</li>
              <li>Add <b>Ask for Input</b> → type <b>Text</b> → prompt “Description?”.</li>
              <li>Add <b>Get Contents of URL</b> → paste the web address. Tap ▸ → Method <b>POST</b> → Request Body <b>JSON</b> with fields:
                <br /><code>token</code> = your key, <code>amount</code> = Provided Input (Amount), <code>category</code> = Menu Result, <code>description</code> = Provided Input (Description).</li>
              <li>Add <b>Show Notification</b> (optional) to confirm it saved.</li>
              <li>iPhone <b>Settings</b> → <b>Accessibility</b> → <b>Touch</b> → <b>Back Tap</b> → <b>Double Tap</b> → pick “Add Expense”.</li>
            </ol>
            <p className="text-xs text-muted-foreground">Expenses are saved with today’s date and show up when you open the app.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function CopyRow({ label, value, onCopy }: { label: string; value: string; onCopy: (v: string, l: string) => void }) {
  return (
    <div className="rounded-2xl bg-muted p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="flex-1 truncate text-xs">{value}</code>
        <button onClick={() => onCopy(value, label)} aria-label={`Copy ${label}`} className="touch-target flex items-center justify-center rounded-xl bg-card px-3">
          <Copy className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
