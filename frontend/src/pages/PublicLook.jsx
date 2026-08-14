import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { API } from "@/lib/api";
import { Sparkles } from "lucide-react";
import EcoBadge from "@/components/EcoBadge";

export default function PublicLook() {
  const { shareId } = useParams();
  const [look, setLook] = useState(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    fetch(`${API}/public/looks/${shareId}`)
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then(setLook)
      .catch(() => setErr(true));
  }, [shareId]);

  if (err) return <div className="max-w-5xl mx-auto p-16 text-center text-neutral-500">Look not found.</div>;
  if (!look) return <div className="max-w-5xl mx-auto p-16 text-neutral-500">Loading…</div>;

  const total = look.items.reduce((s, i) => s + (i.price || 0), 0);

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <header className="border-b bg-white">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="editorial-heading text-2xl">FitAI</span>
          </Link>
          <Link to="/register" className="text-sm underline hover:text-orange-600">Get your own look book →</Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-12">
        <div className="text-center mb-10">
          <div className="overline text-neutral-500">{look.owner_name}'s look</div>
          <h1 className="editorial-heading text-5xl sm:text-6xl mt-3">{look.name}</h1>
          {look.occasion && <div className="text-neutral-500 mt-2 text-sm">for {look.occasion}</div>}
          {look.caption && (
            <p className="mt-6 text-lg font-serif italic text-neutral-700 max-w-2xl mx-auto border-l-2 border-orange-500 pl-4 text-left">
              "{look.caption}"
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-6 mb-10" data-testid="public-look-items">
          {look.items.map((p) => (
            <Link to={`/product/${p.id}`} key={p.id} className="group">
              <div className="aspect-[3/4] overflow-hidden bg-neutral-100 rounded-md">
                <img src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div className="mt-2">
                <div className="overline text-neutral-500">{p.brand}</div>
                <div className="text-sm truncate">{p.name}</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-sm font-mono">₹{p.price.toLocaleString("en-IN")}</span>
                  {p.eco_rating && <EcoBadge rating={p.eco_rating} score={p.eco_score} compact />}
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="border-t pt-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="overline text-neutral-500">Total look value</div>
            <div className="editorial-heading text-3xl mt-1">₹{total.toLocaleString("en-IN")}</div>
          </div>
          <Link to="/shop" className="rounded-full bg-black text-white hover:bg-orange-600 transition-colors duration-200 h-11 px-6 inline-flex items-center">
            Shop the look
          </Link>
        </div>
      </main>
    </div>
  );
}
