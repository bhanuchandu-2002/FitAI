import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Users, ShoppingBag, Heart, Shirt, MessageSquare, Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function Admin() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [err, setErr] = useState(null);
  const [ingestUrl, setIngestUrl] = useState("");
  const [ingesting, setIngesting] = useState(false);
  const [lastIngested, setLastIngested] = useState(null);

  const loadStats = () => {
    api.get("/admin/stats").then(({ data }) => setStats(data)).catch((e) => setErr(e.response?.data?.detail || "Access denied"));
    api.get("/admin/users").then(({ data }) => setUsers(data)).catch(() => {});
  };

  useEffect(() => { loadStats(); }, []);

  const ingest = async () => {
    if (!ingestUrl.trim()) return;
    setIngesting(true);
    try {
      const { data } = await api.post("/admin/ingest", { url: ingestUrl.trim() });
      setLastIngested(data);
      setIngestUrl("");
      toast.success(`Ingested: ${data.name}`);
      loadStats();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Ingest failed");
    } finally {
      setIngesting(false);
    }
  };

  if (err) return <div className="max-w-7xl mx-auto p-16 text-center text-neutral-500">{err}</div>;
  if (!stats) return <div className="max-w-7xl mx-auto p-16 text-neutral-500">Loading admin…</div>;

  const kpis = [
    { icon: Users, label: "Users", value: stats.users },
    { icon: ShoppingBag, label: "Products", value: stats.products },
    { icon: Heart, label: "Wishlist items", value: stats.wishlists },
    { icon: Shirt, label: "Closet items", value: stats.closet_items },
    { icon: MessageSquare, label: "Chat messages", value: stats.chat_messages },
  ];

  return (
    <div className="bg-[#0F0F0F] text-white min-h-screen noise-bg">
      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="mb-8">
          <div className="overline text-orange-400">Executive dashboard</div>
          <h1 className="editorial-heading text-5xl mt-2">FitAI Command</h1>
        </div>

        {/* KPIs - High density grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-10" data-testid="admin-kpis">
          {kpis.map((k) => (
            <div key={k.label} className="p-5 border border-white/10 rounded-md bg-white/5">
              <div className="flex items-center gap-2 text-white/50 overline">
                <k.icon className="w-3 h-3" /> {k.label}
              </div>
              <div className="font-mono text-4xl mt-2">{k.value}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="p-6 border border-white/10 rounded-md bg-white/5">
            <div className="overline text-white/50 mb-4 flex items-center gap-2">
              <Download className="w-3 h-3" /> Marketplace ingest
            </div>
            <p className="text-xs text-white/50 mb-3">Paste a product URL (Myntra, Amazon, Zara, etc). We scrape + enrich with Claude.</p>
            <div className="flex gap-2">
              <Input
                data-testid="ingest-url"
                value={ingestUrl}
                onChange={(e) => setIngestUrl(e.target.value)}
                placeholder="https://www.myntra.com/tshirts/..."
                className="bg-white/5 border-white/20 text-white placeholder:text-white/30"
              />
              <Button
                data-testid="ingest-btn"
                onClick={ingest}
                disabled={ingesting || !ingestUrl.trim()}
                className="rounded-full bg-orange-500 hover:bg-orange-600 shrink-0"
              >
                {ingesting ? "..." : "Ingest"}
              </Button>
            </div>
            {lastIngested && (
              <div className="mt-4 flex gap-3 items-center border border-emerald-500/30 rounded-md p-3 bg-emerald-500/10">
                <img src={lastIngested.image} alt="" className="w-12 h-12 rounded object-cover" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm truncate">{lastIngested.name}</div>
                  <div className="text-xs text-white/50">{lastIngested.brand} · ₹{lastIngested.price}</div>
                </div>
              </div>
            )}
          </div>

          <div className="p-6 border border-white/10 rounded-md bg-white/5">
            <div className="overline text-white/50 mb-4">Products by category</div>
            <div className="space-y-3">
              {stats.by_category.map((c) => {
                const max = Math.max(...stats.by_category.map((x) => x.count));
                return (
                  <div key={c.category} className="flex items-center gap-3">
                    <div className="w-24 text-sm">{c.category}</div>
                    <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full bg-orange-500" style={{ width: `${(c.count / max) * 100}%` }} />
                    </div>
                    <div className="font-mono text-sm w-8 text-right">{c.count}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-6 border border-white/10 rounded-md bg-white/5">
            <div className="overline text-white/50 mb-4">Most wishlisted</div>
            {stats.top_wishlisted.length === 0 ? (
              <div className="text-sm text-white/40">No wishlist data yet.</div>
            ) : (
              <div className="space-y-3">
                {stats.top_wishlisted.map((t) => (
                  <div key={t.product.id} className="flex items-center gap-3">
                    <img src={t.product.image} className="w-10 h-10 rounded object-cover" alt="" />
                    <div className="flex-1 text-sm truncate">{t.product.name}</div>
                    <div className="font-mono text-sm text-orange-400">×{t.wishlist_count}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-6 border border-white/10 rounded-md bg-white/5">
          <div className="overline text-white/50 mb-4">Recent users</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-white/50 overline text-xs">
                  <th className="pb-3">Name</th>
                  <th className="pb-3">Email</th>
                  <th className="pb-3">Role</th>
                  <th className="pb-3">Style</th>
                  <th className="pb-3">Joined</th>
                </tr>
              </thead>
              <tbody data-testid="admin-users-table">
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-white/5">
                    <td className="py-3">{u.name}</td>
                    <td className="py-3 text-white/60">{u.email}</td>
                    <td className="py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${u.role === "admin" ? "bg-orange-500" : "bg-white/10"}`}>{u.role}</span>
                    </td>
                    <td className="py-3 text-white/60 truncate max-w-[200px]">{(u.body_profile?.style_prefs || []).join(", ") || "—"}</td>
                    <td className="py-3 text-white/40 font-mono text-xs">{u.created_at?.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
