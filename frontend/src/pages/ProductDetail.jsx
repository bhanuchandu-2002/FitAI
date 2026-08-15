import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Heart, Ruler, Sparkles, TrendingUp, Shirt, Wand2, Leaf, AlertTriangle, ShoppingBag, Scissors } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import TryOnDialog from "@/components/TryOnDialog";
import GreenerDialog from "@/components/GreenerDialog";
import EcoBadge from "@/components/EcoBadge";

export default function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [p, setP] = useState(null);
  const [alts, setAlts] = useState([]);
  const [selectedSize, setSelectedSize] = useState(null);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [greenerOpen, setGreenerOpen] = useState(false);
  const [alterations, setAlterations] = useState(null);
  const [groups, setGroups] = useState([]);

  const load = async () => {
    const { data } = await api.get(`/products/${id}`);
    setP(data);
    setSelectedSize(data.size_prediction?.size || data.sizes?.[0]);
    const { data: a } = await api.get(`/products/${id}/alternatives`);
    setAlts(a);
    if (data.size_prediction) {
      try {
        const { data: alt } = await api.get(`/products/${id}/alterations`);
        setAlterations(alt.advisable ? alt : null);
      } catch {}
    }
    try {
      const { data: gs } = await api.get("/groups");
      setGroups(gs);
    } catch {}
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const addBag = async () => {
    if (!user) return toast.error("Please log in first");
    await api.post(`/bag/${id}`, null, { params: { size: selectedSize } });
    toast.success("Added to bag — try it on from /bag");
  };
  const addToGroup = async (gid) => {
    await api.post(`/groups/${gid}/items`, { product_id: id });
    toast.success("Added to group");
  };

  const addWish = async () => {
    if (!user) return toast.error("Please log in first");
    await api.post(`/wishlist/${id}`);
    toast.success("Added to wishlist");
  };
  const addCloset = async () => {
    if (!user) return toast.error("Please log in first");
    await api.post(`/closet`, { product_id: id });
    toast.success("Added to AI Closet");
  };
  const submitFeedback = async (fit) => {
    if (!user) return toast.error("Please log in first");
    await api.post(`/size-feedback`, { product_id: id, size: selectedSize, fit });
    toast.success("Thanks — we'll learn from this");
  };

  if (!p) return <div className="max-w-7xl mx-auto px-6 py-20 text-neutral-500">Loading…</div>;

  const conf = p.ai?.score;
  const sizePred = p.size_prediction;

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7">
          <div className="aspect-[4/5] overflow-hidden rounded-lg bg-neutral-100">
            <img src={p.image} alt={p.name} className="w-full h-full object-cover" data-testid="product-image" />
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="overline text-neutral-500">{p.brand}</div>
            <h1 className="editorial-heading text-4xl mt-2">{p.name}</h1>
            <div className="mt-3 flex items-center gap-3">
              <div className="text-2xl font-mono">₹{p.price.toLocaleString("en-IN")}</div>
              {conf !== undefined && (
                <Badge className="bg-emerald-500 hover:bg-emerald-600 rounded-full">
                  {conf}% match
                </Badge>
              )}
            </div>
          </div>

          <p className="text-neutral-600 text-sm">{p.description}</p>

          {/* Return risk warning - shown when fit confidence < 60 */}
          {p.return_risk && (
            <div className="border border-amber-400 bg-amber-50 rounded-md p-4" data-testid="return-risk-warning">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="text-sm font-medium text-amber-900">Return risk detected</div>
                  <p className="text-xs text-amber-800 mt-1">{p.return_risk.message}</p>
                  {(p.return_risk.size_down || p.return_risk.size_up) && (
                    <div className="mt-2 flex gap-2">
                      {p.return_risk.size_down && (
                        <button
                          data-testid="risk-size-down"
                          onClick={() => setSelectedSize(p.return_risk.size_down)}
                          className="text-xs px-3 py-1 rounded-full bg-white border border-amber-400 hover:bg-amber-100 transition-colors duration-200"
                        >
                          Try size {p.return_risk.size_down}
                        </button>
                      )}
                      {p.return_risk.size_up && (
                        <button
                          data-testid="risk-size-up"
                          onClick={() => setSelectedSize(p.return_risk.size_up)}
                          className="text-xs px-3 py-1 rounded-full bg-white border border-amber-400 hover:bg-amber-100 transition-colors duration-200"
                        >
                          Try size {p.return_risk.size_up}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Sustainability card */}
          {p.eco_rating && (
            <div className="border rounded-md p-4" data-testid="sustainability-panel">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Leaf className="w-4 h-4 text-emerald-600" />
                  <span className="overline text-neutral-500">Sustainability</span>
                </div>
                <EcoBadge rating={p.eco_rating} score={p.eco_score} />
              </div>
              <div className="mt-3 flex items-center gap-4">
                <div className="flex-1">
                  <div className="text-xs text-neutral-500">Fabric composition</div>
                  <div className="text-sm mt-0.5">{p.fabric}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-neutral-500">Eco score</div>
                  <div className="font-mono text-lg">{p.eco_score}/100</div>
                </div>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${p.eco_score}%` }} />
              </div>
              {(p.eco_rating === "D" || p.eco_rating === "E") && (
                <button
                  onClick={() => setGreenerOpen(true)}
                  data-testid="pdp-swap-greener"
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2 rounded-full border border-emerald-500 text-emerald-700 text-sm hover:bg-emerald-500 hover:text-white transition-colors duration-200"
                >
                  <Leaf className="w-3.5 h-3.5" /> Swap for a greener piece
                </button>
              )}
            </div>
          )}

          {/* Size selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-medium">Size</div>
              {sizePred?.size && (
                <div className="text-xs text-emerald-600 font-mono">
                  AI suggests: {sizePred.size} ({sizePred.confidence}%)
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {p.sizes.map((s) => (
                <button
                  key={s}
                  data-testid={`size-${s}`}
                  onClick={() => setSelectedSize(s)}
                  className={`px-4 py-2 border rounded-md text-sm transition-colors duration-200 ${
                    s === selectedSize ? "border-black bg-black text-white" : "border-neutral-300 hover:border-black"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3">
            <Button
              data-testid="pdp-wishlist"
              onClick={addWish}
              variant="outline"
              className="flex-1 h-12 rounded-full border-black/20 hover:bg-black hover:text-white transition-colors duration-200"
            >
              <Heart className="w-4 h-4 mr-2" /> Wishlist
            </Button>
            <Button
              data-testid="pdp-add-bag"
              onClick={addBag}
              className="flex-1 h-12 rounded-full bg-black hover:bg-orange-600 transition-colors duration-200"
            >
              <ShoppingBag className="w-4 h-4 mr-2" /> Add to Bag
            </Button>
          </div>

          <div className="flex gap-3">
            <Button
              data-testid="pdp-add-closet"
              onClick={addCloset}
              variant="outline"
              className="flex-1 h-11 rounded-full border-black/20 hover:bg-black hover:text-white transition-colors duration-200"
              size="sm"
            >
              <Shirt className="w-4 h-4 mr-2" /> Save to Closet
            </Button>
            {groups.length > 0 && (
              <select
                data-testid="pdp-group-select"
                onChange={(e) => e.target.value && addToGroup(e.target.value)}
                defaultValue=""
                className="flex-1 h-11 rounded-full border border-black/20 px-4 text-sm hover:bg-black hover:text-white transition-colors duration-200 bg-white"
              >
                <option value="" disabled>Add to group…</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name} ({g.code})</option>
                ))}
              </select>
            )}
          </div>

          {user && (
            <Button
              data-testid="pdp-tryon"
              onClick={() => setTryOnOpen(true)}
              variant="outline"
              className="w-full h-12 rounded-full border-orange-500 text-orange-600 hover:bg-orange-500 hover:text-white transition-colors duration-200"
            >
              <Wand2 className="w-4 h-4 mr-2" /> Try it on with Digital Twin
            </Button>
          )}

          {/* Alteration Advisor */}
          {alterations && (
            <div className="border border-orange-300 bg-orange-50 rounded-md p-4" data-testid="alteration-advisor">
              <div className="flex items-start gap-3">
                <Scissors className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="text-sm font-medium text-orange-900">Consider a tailor, not a swap</div>
                  <p className="text-xs text-orange-800 mt-1">{alterations.note}</p>
                  <ul className="mt-2 space-y-1 text-xs text-orange-900">
                    {alterations.suggestions.map((s, i) => (
                      <li key={i}><b>{s.area}:</b> {s.action}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* AI Explainability Bento */}
          {user && conf !== undefined && (
            <div className="bg-[#0F0F0F] text-white rounded-lg p-6 noise-bg" data-testid="ai-explain-panel">
              <div className="flex items-center gap-2 overline text-orange-400">
                <Sparkles className="w-3 h-3" /> Why this is right for you
              </div>
              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="col-span-2 md:col-span-1 p-4 rounded-md bg-white/5 border border-white/10">
                  <div className="overline text-white/50">Fit Score</div>
                  <div className="font-mono text-3xl mt-1">{sizePred?.confidence || 85}%</div>
                  <Progress value={sizePred?.confidence || 85} className="h-1 mt-3 bg-white/10" />
                  <p className="text-xs text-white/60 mt-2">{sizePred?.note}</p>
                </div>
                <div className="col-span-2 md:col-span-1 p-4 rounded-md bg-white/5 border border-white/10">
                  <div className="overline text-white/50">Style Match</div>
                  <div className="font-mono text-3xl mt-1">{conf}%</div>
                  <Progress value={conf} className="h-1 mt-3 bg-white/10" />
                  <p className="text-xs text-white/60 mt-2">Based on your preferences</p>
                </div>
                <div className="col-span-2 p-4 rounded-md bg-white/5 border border-white/10">
                  <div className="overline text-white/50">Reasons</div>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {(p.ai.reasons || []).map((r, i) => (
                      <li key={i} className="flex gap-2"><span className="text-orange-400">→</span> {r}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Fit feedback */}
              <div className="mt-4 pt-4 border-t border-white/10">
                <div className="overline text-white/50 mb-2">Already own this? Tell us the fit</div>
                <div className="flex gap-2">
                  {["small", "perfect", "large"].map((f) => (
                    <button
                      key={f}
                      data-testid={`fit-feedback-${f}`}
                      onClick={() => submitFeedback(f)}
                      className="text-xs px-3 py-1.5 rounded-full border border-white/20 hover:bg-white hover:text-black transition-colors duration-200 capitalize"
                    >
                      Ran {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {p.tags?.map((t) => (
              <span key={t} className="text-xs px-2 py-1 bg-neutral-100 rounded-full">{t}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Alternatives */}
      {alts.length > 0 && (
        <section className="mt-24">
          <div className="flex items-center gap-2 mb-6">
            <TrendingUp className="w-4 h-4" />
            <h2 className="editorial-heading text-3xl">You might also love</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10">
            {alts.slice(0, 4).map((a) => <ProductCard key={a.id} product={a} />)}
          </div>
        </section>
      )}

      {p && <TryOnDialog open={tryOnOpen} onOpenChange={setTryOnOpen} product={p} />}
      {p && <GreenerDialog open={greenerOpen} onOpenChange={setGreenerOpen} productId={p.id} />}
    </div>
  );
}
