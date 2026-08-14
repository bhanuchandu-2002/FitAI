import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Sparkles, Bookmark, Share2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Looks() {
  const [looks, setLooks] = useState([]);
  const [closet, setCloset] = useState([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [occasion, setOccasion] = useState("");
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [l, c] = await Promise.all([api.get("/looks"), api.get("/closet")]);
    setLooks(l.data);
    setCloset(c.data);
  };
  useEffect(() => { load(); }, []);

  const toggle = (id) => {
    setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);
  };

  const save = async () => {
    if (!name.trim() || selected.length === 0) {
      toast.error("Name your look and pick at least one item");
      return;
    }
    setSaving(true);
    try {
      await api.post("/looks", { name, occasion: occasion || null, product_ids: selected });
      toast.success("Look saved to your book");
      setOpen(false);
      setName(""); setOccasion(""); setSelected([]);
      load();
    } finally {
      setSaving(false);
    }
  };

  const caption = async (id) => {
    const t = toast.loading("Writing your caption…");
    try {
      await api.post(`/looks/${id}/caption`);
      toast.dismiss(t);
      toast.success("Caption added");
      load();
    } catch {
      toast.dismiss(t);
      toast.error("Caption failed");
    }
  };

  const remove = async (id) => {
    await api.delete(`/looks/${id}`);
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
        <div>
          <div className="overline text-neutral-500">Your look book</div>
          <h1 className="editorial-heading text-5xl mt-2">Outfits, curated</h1>
          <p className="text-neutral-600 mt-2 text-sm max-w-lg">
            Mix items from your AI Closet into full looks. Save, caption, and re-wear on demand.
          </p>
        </div>
        <Button
          data-testid="looks-new"
          disabled={closet.length === 0}
          onClick={() => setOpen(true)}
          className="rounded-full bg-black hover:bg-orange-600 transition-colors duration-200 h-11 px-6"
        >
          <Plus className="w-4 h-4 mr-2" /> New Look
        </Button>
      </div>

      {closet.length === 0 && (
        <div className="p-6 border border-dashed rounded-md text-sm text-neutral-600 mb-8">
          Add items to your <Link to="/closet" className="underline">AI Closet</Link> first, then start styling.
        </div>
      )}

      {looks.length === 0 ? (
        <div className="text-center py-24 border rounded-lg">
          <Bookmark className="w-10 h-10 mx-auto text-neutral-300" />
          <p className="mt-4 text-neutral-500">No looks yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6" data-testid="looks-grid">
          {looks.map((l) => (
            <div key={l.id} className="border rounded-lg p-4 bg-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="editorial-heading text-2xl">{l.name}</h3>
                  {l.occasion && <div className="text-xs text-neutral-500 mt-0.5">{l.occasion}</div>}
                </div>
                <button onClick={() => remove(l.id)} data-testid={`look-delete-${l.id}`} className="text-neutral-400 hover:text-red-600 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 mt-4">
                {l.items.slice(0, 4).map((it) => (
                  <Link key={it.id} to={`/product/${it.id}`} className="aspect-square rounded-md overflow-hidden bg-neutral-100">
                    <img src={it.image} alt={it.name} className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                  </Link>
                ))}
              </div>
              {l.caption ? (
                <p className="mt-4 text-sm text-neutral-700 italic border-l-2 border-orange-500 pl-3">"{l.caption}"</p>
              ) : (
                <Button
                  variant="outline" size="sm"
                  onClick={() => caption(l.id)}
                  data-testid={`look-caption-${l.id}`}
                  className="mt-4 rounded-full border-black/20 hover:bg-black hover:text-white transition-colors duration-200"
                >
                  <Sparkles className="w-3 h-3 mr-1.5" /> Write AI caption
                </Button>
              )}
              {l.share_id && (
                <div className="mt-3 pt-3 border-t flex items-center justify-between gap-2">
                  <div className="text-xs text-neutral-500 truncate">
                    /l/{l.share_id}
                  </div>
                  <button
                    data-testid={`look-share-${l.id}`}
                    onClick={() => {
                      const url = `${window.location.origin}/l/${l.share_id}`;
                      navigator.clipboard.writeText(url);
                      toast.success("Public link copied");
                    }}
                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full border border-black/20 hover:bg-black hover:text-white transition-colors duration-200"
                  >
                    <Share2 className="w-3 h-3" /> Share
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="editorial-heading text-3xl">Build a new look</DialogTitle>
            <DialogDescription>Pick pieces from your closet and give it a name.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name</Label>
              <Input data-testid="look-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sunday brunch fit" className="mt-1" />
            </div>
            <div>
              <Label>Occasion (optional)</Label>
              <Input data-testid="look-occasion" value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="Coffee date, campus, wedding..." className="mt-1" />
            </div>
            <div>
              <Label>Choose items ({selected.length} selected)</Label>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {closet.map((p) => {
                  const on = selected.includes(p.id);
                  return (
                    <button
                      type="button"
                      key={p.id}
                      data-testid={`look-item-${p.id}`}
                      onClick={() => toggle(p.id)}
                      className={`aspect-square rounded-md overflow-hidden relative transition-transform duration-200 ${on ? "ring-2 ring-orange-500 ring-offset-2" : "hover:scale-[1.02]"}`}
                    >
                      <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                      {on && <div className="absolute inset-0 bg-orange-500/20" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} className="rounded-full">Cancel</Button>
            <Button data-testid="look-save" onClick={save} disabled={saving} className="rounded-full bg-black hover:bg-orange-600 transition-colors duration-200">
              {saving ? "Saving..." : "Save look"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
