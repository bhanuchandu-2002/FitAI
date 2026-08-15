import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShoppingBag, Trash2, Wand2, Sparkles, X, Video } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import RunwayDialog from "@/components/RunwayDialog";

const POSES = [
  { key: "front", label: "Front" },
  { key: "side", label: "Side" },
  { key: "back", label: "Back" },
  { key: "walking", label: "Walking" },
  { key: "posing", label: "Editorial" },
  { key: "casual", label: "Casual" },
];

export default function Bag() {
  const [items, setItems] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [runwayId, setRunwayId] = useState(null);
  const [avatarStatus, setAvatarStatus] = useState(null);
  const [pose, setPose] = useState("front");
  const [tryOnImg, setTryOnImg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get("/bag").then(({ data }) => setItems(data));

  useEffect(() => {
    load();
    api.get("/avatar/status").then(({ data }) => setAvatarStatus(data));
  }, []);

  const remove = async (pid) => {
    await api.delete(`/bag/${pid}`);
    load();
  };

  const openTryOn = (pid) => {
    setOpenId(pid);
    setPose("front");
    setTryOnImg(null);
  };

  const runTryOn = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/tryon/bag", { product_id: openId, pose });
      setTryOnImg(data.image);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Try-on failed");
    } finally {
      setBusy(false);
    }
  };

  const selected = items.find((i) => i.product_id === openId)?.product;

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-10">
        <div className="md:col-span-7">
          <div className="overline text-neutral-500">Your bag</div>
          <h1 className="editorial-heading text-5xl mt-2">Bag & try-on</h1>
          <p className="text-neutral-600 mt-3 max-w-lg text-sm">
            Add pieces to your bag from any product page, then try them on your avatar in different poses before you buy.
          </p>
        </div>
        <div className="md:col-span-5">
          {avatarStatus?.avatar ? (
            <div className="flex items-center gap-4 p-4 border rounded-lg">
              <img src={avatarStatus.avatar} alt="Avatar" className="w-16 h-20 rounded-md object-cover" data-testid="bag-avatar-thumb" />
              <div className="flex-1">
                <div className="overline text-neutral-500">Avatar ready</div>
                <p className="text-sm mt-1">Pick any bag item to see it on you.</p>
              </div>
              <Link to="/avatar" className="text-xs underline text-neutral-600 hover:text-orange-600">Edit</Link>
            </div>
          ) : (
            <div className="p-4 border border-dashed rounded-lg flex items-center gap-3">
              <Sparkles className="w-8 h-8 text-orange-500 shrink-0" />
              <div className="flex-1">
                <div className="text-sm font-medium">Build your avatar first</div>
                <p className="text-xs text-neutral-500">Upload photos to unlock personalised try-on.</p>
              </div>
              <Link to="/avatar">
                <Button size="sm" className="rounded-full bg-black hover:bg-orange-600 transition-colors duration-200" data-testid="bag-build-avatar">
                  Build
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-24 border rounded-lg" data-testid="bag-empty">
          <ShoppingBag className="w-10 h-10 mx-auto text-neutral-300" />
          <p className="mt-4 text-neutral-500">Your bag is empty.</p>
          <Link to="/shop" className="underline mt-2 inline-block">Discover pieces →</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="bag-grid">
          {items.map(({ product: p, size }) => (
            <div key={p.id} className="border rounded-lg p-4 bg-white">
              <div className="flex gap-4">
                <Link to={`/product/${p.id}`} className="w-24 h-32 rounded-md overflow-hidden bg-neutral-100 shrink-0">
                  <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                </Link>
                <div className="flex-1 min-w-0">
                  <div className="overline text-neutral-500 truncate">{p.brand}</div>
                  <div className="text-sm font-medium truncate mt-1">{p.name}</div>
                  <div className="text-sm font-mono mt-1">₹{p.price.toLocaleString("en-IN")}</div>
                  {size && <div className="text-xs text-neutral-500 mt-0.5">Size {size}</div>}
                </div>
                <button
                  onClick={() => remove(p.id)}
                  data-testid={`bag-remove-${p.id}`}
                  className="text-neutral-400 hover:text-red-600 transition-colors duration-200 self-start"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <Button
                onClick={() => openTryOn(p.id)}
                disabled={!avatarStatus?.avatar}
                data-testid={`bag-tryon-${p.id}`}
                className="w-full mt-3 rounded-full bg-orange-500 hover:bg-orange-600 transition-colors duration-200"
                size="sm"
              >
                <Wand2 className="w-3.5 h-3.5 mr-2" /> Try on
              </Button>
              <Button
                onClick={() => setRunwayId(p.id)}
                disabled={!avatarStatus?.avatar}
                data-testid={`bag-runway-${p.id}`}
                variant="outline"
                className="w-full mt-2 rounded-full border-black/20 hover:bg-black hover:text-white transition-colors duration-200"
                size="sm"
              >
                <Video className="w-3.5 h-3.5 mr-2" /> Live runway
              </Button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!openId} onOpenChange={(v) => !v && setOpenId(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden bg-[#0F0F0F] text-white border-white/10">
          <DialogHeader className="p-6 border-b border-white/10">
            <DialogTitle className="editorial-heading text-3xl flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-orange-400" /> Try on {selected?.name}
            </DialogTitle>
            <DialogDescription className="text-white/60">
              Pick a pose — walk, pose, or take it casual.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2">
            <div className="p-6 border-r border-white/10">
              <div className="overline text-white/50 mb-3">Pose</div>
              <div className="grid grid-cols-3 gap-2 mb-4">
                {POSES.map((p) => (
                  <button
                    key={p.key}
                    data-testid={`pose-${p.key}`}
                    onClick={() => setPose(p.key)}
                    className={`py-2.5 px-3 rounded-md border text-sm transition-colors duration-200 ${
                      pose === p.key ? "bg-white text-black border-white" : "border-white/20 hover:border-white"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {selected && (
                <div className="mt-4 p-3 rounded-md bg-white/5 border border-white/10">
                  <div className="flex gap-3">
                    <img src={selected.image} alt="" className="w-14 h-14 rounded object-cover" />
                    <div className="flex-1 min-w-0">
                      <div className="overline text-white/50 truncate">{selected.brand}</div>
                      <div className="text-sm truncate">{selected.name}</div>
                    </div>
                  </div>
                </div>
              )}
              <Button
                onClick={runTryOn}
                disabled={busy}
                data-testid="pose-run"
                className="w-full mt-4 h-11 rounded-full bg-orange-500 hover:bg-orange-600 transition-colors duration-200"
              >
                {busy ? "Rendering…" : "Render this pose"}
              </Button>
              <p className="text-xs text-white/40 mt-2 text-center">
                Uses Nano Banana. First render can take ~15–30s.
              </p>
            </div>
            <div className="p-6">
              <div className="overline text-white/50 mb-3">Preview</div>
              {busy ? (
                <div className="aspect-[3/4] rounded-md border border-white/10 flex items-center justify-center bg-white/5 animate-pulse">
                  <Sparkles className="w-8 h-8 text-orange-500 animate-pulse" />
                </div>
              ) : tryOnImg ? (
                <img src={tryOnImg} alt="Try-on" className="w-full aspect-[3/4] object-cover rounded-md" data-testid="pose-result" />
              ) : (
                <div className="aspect-[3/4] rounded-md border border-white/10 flex items-center justify-center bg-white/5">
                  <p className="text-sm text-white/40 px-6 text-center">Pick a pose and render.</p>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <RunwayDialog
        open={!!runwayId}
        onOpenChange={(v) => !v && setRunwayId(null)}
        product={items.find((i) => i.product_id === runwayId)?.product}
      />
    </div>
  );
}
