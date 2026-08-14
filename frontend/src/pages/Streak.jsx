import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Flame, TrendingUp, Sparkles, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";

export default function Streak() {
  const [data, setData] = useState({ streak: 0, avg_score: 0, days_logged: 0, history: [] });
  const [open, setOpen] = useState(false);
  const [closet, setCloset] = useState([]);
  const [picked, setPicked] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = () => api.get("/style-score/history").then(({ data }) => setData(data));
  useEffect(() => {
    load();
    api.get("/closet").then(({ data }) => setCloset(data));
  }, []);

  const submit = async () => {
    if (picked.length === 0) return toast.error("Pick at least one item you wore today");
    setSaving(true);
    try {
      const { data } = await api.post("/style-score/log", { product_ids: picked });
      toast.success(`Today's style score: ${data.score}`);
      setOpen(false);
      setPicked([]);
      load();
    } finally { setSaving(false); }
  };

  const today = new Date().toISOString().slice(0, 10);
  const already = data.history.some((h) => h.date === today);

  // Build a 30-day heatmap
  const cells = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const entry = data.history.find((h) => h.date === iso);
    cells.push({ iso, score: entry?.score || 0 });
  }

  const heatColor = (s) => {
    if (!s) return "bg-neutral-100";
    if (s >= 85) return "bg-emerald-500";
    if (s >= 70) return "bg-emerald-400";
    if (s >= 55) return "bg-amber-400";
    return "bg-red-400";
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-10">
        <div className="md:col-span-7">
          <div className="overline text-neutral-500">Habit</div>
          <h1 className="editorial-heading text-5xl mt-2">Style score streak</h1>
          <p className="text-neutral-600 mt-3 text-sm max-w-lg">
            Log what you wore each day. Confident + sustainable picks push your score higher — keep the streak alive.
          </p>
          <Button
            onClick={() => setOpen(true)}
            disabled={already}
            data-testid="streak-log"
            className="mt-6 rounded-full bg-black hover:bg-orange-600 transition-colors duration-200 h-11 px-6"
          >
            <Plus className="w-4 h-4 mr-2" />
            {already ? "You logged today ✓" : "Log today's outfit"}
          </Button>
        </div>
        <div className="md:col-span-5 grid grid-cols-3 gap-4">
          <div className="border rounded-lg p-4 bg-white">
            <div className="flex items-center gap-2 text-neutral-500">
              <Flame className="w-4 h-4 text-orange-500" />
              <span className="overline">Streak</span>
            </div>
            <div className="font-mono text-4xl mt-2">{data.streak}</div>
            <div className="text-xs text-neutral-500 mt-1">day{data.streak === 1 ? "" : "s"}</div>
          </div>
          <div className="border rounded-lg p-4 bg-white">
            <div className="flex items-center gap-2 text-neutral-500">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              <span className="overline">Avg</span>
            </div>
            <div className="font-mono text-4xl mt-2">{data.avg_score}</div>
            <div className="text-xs text-neutral-500 mt-1">/100</div>
          </div>
          <div className="border rounded-lg p-4 bg-white">
            <div className="flex items-center gap-2 text-neutral-500">
              <Sparkles className="w-4 h-4 text-orange-500" />
              <span className="overline">Logged</span>
            </div>
            <div className="font-mono text-4xl mt-2">{data.days_logged}</div>
            <div className="text-xs text-neutral-500 mt-1">day{data.days_logged === 1 ? "" : "s"}</div>
          </div>
        </div>
      </div>

      <section className="mb-10">
        <div className="overline text-neutral-500 mb-4">Last 30 days</div>
        <div className="flex gap-1.5" data-testid="streak-heatmap">
          {cells.map((c) => (
            <div key={c.iso} title={`${c.iso}: ${c.score || "no log"}`} className={`h-10 flex-1 rounded ${heatColor(c.score)} transition-colors duration-200`} />
          ))}
        </div>
      </section>

      <section>
        <div className="overline text-neutral-500 mb-4">Recent outfits</div>
        {data.history.length === 0 ? (
          <div className="text-center py-16 border rounded-lg text-neutral-500 text-sm">No logs yet.</div>
        ) : (
          <div className="space-y-2">
            {data.history.slice(0, 10).map((h) => (
              <div key={h.id} className="border rounded-lg p-4 flex items-center gap-4">
                <div className="font-mono text-xs text-neutral-500 w-24">{h.date}</div>
                <div className="flex-1">
                  <div className="text-sm">Score <span className="font-mono">{h.score}</span> · Style {h.breakdown.style} · Eco {h.breakdown.sustainability} · Cohesion {h.breakdown.cohesion}</div>
                </div>
                <div className="font-mono text-2xl">{h.score >= 70 ? "🔥" : h.score >= 50 ? "✨" : "→"}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="editorial-heading text-3xl">What did you wear today?</DialogTitle>
            <DialogDescription>Pick pieces from your closet — we'll score the fit.</DialogDescription>
          </DialogHeader>
          {closet.length === 0 ? (
            <p className="text-sm text-neutral-500">Add items to your closet first.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {closet.map((p) => {
                const on = picked.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`streak-pick-${p.id}`}
                    onClick={() => setPicked((s) => on ? s.filter((x) => x !== p.id) : [...s, p.id])}
                    className={`aspect-square rounded-md overflow-hidden relative transition-transform duration-200 ${on ? "ring-2 ring-orange-500 ring-offset-2" : "hover:scale-[1.02]"}`}
                  >
                    <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                    {on && <div className="absolute inset-0 bg-orange-500/20" />}
                  </button>
                );
              })}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} className="rounded-full">Cancel</Button>
            <Button data-testid="streak-save" onClick={submit} disabled={saving} className="rounded-full bg-black hover:bg-orange-600 transition-colors duration-200">
              {saving ? "Scoring..." : "Log & score"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
