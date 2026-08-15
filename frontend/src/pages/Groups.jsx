import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Users, Plus, Copy, Share2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";

const EMOJIS = ["❤️", "🔥", "😍", "🤔", "👎"];

export function Groups() {
  const nav = useNavigate();
  const [groups, setGroups] = useState([]);
  const [openNew, setOpenNew] = useState(false);
  const [openJoin, setOpenJoin] = useState(false);
  const [name, setName] = useState("");
  const [occasion, setOccasion] = useState("");
  const [code, setCode] = useState("");

  const load = () => api.get("/groups").then(({ data }) => setGroups(data));
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!name.trim()) return;
    try {
      const { data } = await api.post("/groups", { name, occasion: occasion || null });
      toast.success("Group created");
      setOpenNew(false); setName(""); setOccasion("");
      nav(`/groups/${data.id}`);
    } catch { toast.error("Failed"); }
  };

  const join = async () => {
    if (!code.trim()) return;
    try {
      const { data } = await api.post(`/groups/join/${code.trim().toUpperCase()}`);
      toast.success("Joined");
      setOpenJoin(false); setCode("");
      if (data.group_id) nav(`/groups/${data.group_id}`);
      else load();
    } catch (e) { toast.error(e.response?.data?.detail || "Invalid code"); }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
        <div>
          <div className="overline text-neutral-500">Together</div>
          <h1 className="editorial-heading text-5xl mt-2">Group wishlists</h1>
          <p className="text-neutral-600 mt-2 text-sm max-w-lg">
            Plan a wedding, birthday or bachelorette wardrobe with friends. React, comment, decide together.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOpenJoin(true)} data-testid="group-join-btn" className="rounded-full border-black/20 hover:bg-black hover:text-white transition-colors duration-200 h-11 px-5">
            Join with code
          </Button>
          <Button onClick={() => setOpenNew(true)} data-testid="group-new-btn" className="rounded-full bg-black hover:bg-orange-600 transition-colors duration-200 h-11 px-5">
            <Plus className="w-4 h-4 mr-2" /> New group
          </Button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="text-center py-24 border rounded-lg">
          <Users className="w-10 h-10 mx-auto text-neutral-300" />
          <p className="mt-4 text-neutral-500">No groups yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="groups-list">
          {groups.map((g) => (
            <Link key={g.id} to={`/groups/${g.id}`} className="border rounded-lg p-5 hover:border-black transition-colors duration-200 bg-white">
              <div className="flex items-start justify-between">
                <h3 className="editorial-heading text-2xl">{g.name}</h3>
                <span className="font-mono text-xs text-neutral-500">{g.code}</span>
              </div>
              {g.occasion && <div className="text-xs text-neutral-500 mt-1">{g.occasion}</div>}
              <div className="mt-4 flex gap-4 text-sm text-neutral-600">
                <span><b className="font-mono">{g.member_ids.length}</b> members</span>
                <span><b className="font-mono">{g.items.length}</b> items</span>
                <span><b className="font-mono">{g.reactions.length}</b> reactions</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* New group */}
      <Dialog open={openNew} onOpenChange={setOpenNew}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="editorial-heading text-3xl">Start a group</DialogTitle>
            <DialogDescription>Invite friends with a 6-character code.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Group name</Label>
              <Input data-testid="group-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Aisha's Wedding" className="mt-1" />
            </div>
            <div>
              <Label>Occasion (optional)</Label>
              <Input data-testid="group-occasion" value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="Sangeet + Wedding" className="mt-1" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenNew(false)} className="rounded-full">Cancel</Button>
            <Button data-testid="group-create" onClick={create} className="rounded-full bg-black hover:bg-orange-600 transition-colors duration-200">Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Join */}
      <Dialog open={openJoin} onOpenChange={setOpenJoin}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="editorial-heading text-3xl">Join a group</DialogTitle>
            <DialogDescription>Enter the 6-character code your friend shared.</DialogDescription>
          </DialogHeader>
          <Input data-testid="group-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} className="font-mono text-center text-2xl h-14 tracking-widest" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenJoin(false)} className="rounded-full">Cancel</Button>
            <Button data-testid="group-join-confirm" onClick={join} className="rounded-full bg-black hover:bg-orange-600 transition-colors duration-200">Join</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function GroupDetail() {
  const { id } = useParams();
  const [g, setG] = useState(null);
  const [commentText, setCommentText] = useState({});

  const load = () => api.get(`/groups/${id}`).then(({ data }) => setG(data));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const copyInvite = () => {
    navigator.clipboard.writeText(g.code);
    toast.success("Code copied");
  };

  const react = async (pid, emoji) => {
    await api.post(`/groups/${id}/react`, { product_id: pid, emoji });
    load();
  };

  const vote = async (pid, choice) => {
    await api.post(`/groups/${id}/vote`, { product_id: pid, vote: choice });
    load();
  };

  const comment = async (pid) => {
    const text = (commentText[pid] || "").trim();
    if (!text) return;
    await api.post(`/groups/${id}/comment`, { product_id: pid, text });
    setCommentText({ ...commentText, [pid]: "" });
    load();
  };

  const remove = async (pid) => {
    await api.delete(`/groups/${id}/items/${pid}`);
    load();
  };

  if (!g) return <div className="max-w-7xl mx-auto p-10 text-neutral-500">Loading…</div>;

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <div className="overline text-neutral-500">{g.occasion || "Group"}</div>
          <h1 className="editorial-heading text-5xl mt-2">{g.name}</h1>
          <div className="flex flex-wrap items-center gap-3 mt-3 text-sm text-neutral-600">
            <span><b className="font-mono">{g.members.length}</b> members: {g.members.map((m) => m.name).join(", ")}</span>
          </div>
        </div>
        <button onClick={copyInvite} data-testid="group-copy-code" className="inline-flex items-center gap-2 border rounded-full px-4 py-2 hover:border-black transition-colors duration-200">
          <Copy className="w-3.5 h-3.5" /> <span className="font-mono">{g.code}</span>
        </button>
      </div>

      <div className="border rounded-lg p-4 bg-neutral-50 text-sm text-neutral-600 mb-8">
        Add items: browse the <Link to="/shop" className="underline">Shop</Link>, open any product, and tap "Add to group" from the wishlist menu. Or add from anyone's wishlist directly.
      </div>

      {g.items.length === 0 ? (
        <div className="text-center py-16 border rounded-lg text-neutral-500 text-sm">Nothing added yet.</div>
      ) : (
        <div className="space-y-6" data-testid="group-items">
          {g.items.map(({ product: p, product_id }) => {
            const reactions = g.reactions.filter((r) => r.product_id === product_id);
            const reactionCounts = reactions.reduce((acc, r) => ({ ...acc, [r.emoji]: (acc[r.emoji] || 0) + 1 }), {});
            const comments = g.comments.filter((c) => c.product_id === product_id);
            const votes = (g.votes || []).filter((v) => v.product_id === product_id);
            const voteCounts = { yes: 0, no: 0, maybe: 0 };
            votes.forEach((v) => { voteCounts[v.vote] = (voteCounts[v.vote] || 0) + 1; });
            const totalVotes = votes.length;
            return (
              <div key={product_id} className="border rounded-lg p-5 bg-white">
                <div className="flex gap-4">
                  <Link to={`/product/${p.id}`} className="w-24 h-32 rounded-md overflow-hidden bg-neutral-100 shrink-0">
                    <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="overline text-neutral-500">{p.brand}</div>
                    <div className="text-sm font-medium mt-1">{p.name}</div>
                    <div className="text-sm font-mono mt-1">₹{p.price.toLocaleString("en-IN")}</div>
                    <div className="mt-3 flex gap-1.5 flex-wrap">
                      {EMOJIS.map((e) => (
                        <button
                          key={e}
                          data-testid={`react-${e}`}
                          onClick={() => react(product_id, e)}
                          className="px-2.5 py-1 border rounded-full text-sm hover:border-black transition-colors duration-200"
                        >
                          {e} {reactionCounts[e] ? <span className="font-mono text-xs text-neutral-500">{reactionCounts[e]}</span> : null}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button onClick={() => remove(product_id)} className="text-neutral-400 hover:text-red-600 text-xs">Remove</button>
                </div>

                {/* Voting */}
                <div className="mt-4 pt-4 border-t">
                  <div className="flex items-center justify-between gap-3">
                    <div className="overline text-neutral-500">Should we?</div>
                    {totalVotes > 0 && (
                      <div className="text-xs text-neutral-500 font-mono">
                        {voteCounts.yes} yes · {voteCounts.no} no · {voteCounts.maybe} maybe
                      </div>
                    )}
                  </div>
                  <div className="mt-2 flex gap-2">
                    {[
                      { key: "yes", label: "Yes", color: "emerald" },
                      { key: "maybe", label: "Maybe", color: "amber" },
                      { key: "no", label: "No", color: "red" },
                    ].map((v) => {
                      const count = voteCounts[v.key] || 0;
                      const pct = totalVotes ? Math.round((count / totalVotes) * 100) : 0;
                      return (
                        <button
                          key={v.key}
                          onClick={() => vote(product_id, v.key)}
                          data-testid={`vote-${v.key}-${product_id}`}
                          className={`flex-1 px-3 py-2 rounded-md border text-sm transition-colors duration-200 hover:border-${v.color}-500 relative overflow-hidden`}
                        >
                          <div className={`absolute inset-y-0 left-0 bg-${v.color}-500/15 transition-all`} style={{ width: `${pct}%` }} />
                          <span className="relative">{v.label} {count > 0 && <span className="font-mono text-xs text-neutral-500">· {count}</span>}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {(comments.length > 0 || true) && (
                  <div className="mt-4 pt-4 border-t space-y-2">
                    {comments.map((c, i) => (
                      <div key={i} className="text-sm">
                        <b>{c.user_name}</b>: <span className="text-neutral-700">{c.text}</span>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <Input
                        placeholder="Say something…"
                        value={commentText[product_id] || ""}
                        onChange={(e) => setCommentText({ ...commentText, [product_id]: e.target.value })}
                        onKeyDown={(e) => e.key === "Enter" && comment(product_id)}
                        className="h-9"
                      />
                      <Button onClick={() => comment(product_id)} size="sm" className="rounded-full bg-black hover:bg-orange-600 transition-colors duration-200">Post</Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
