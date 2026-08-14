import { useState } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sparkles, Wand2, Calendar } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { toast } from "sonner";

const OCCASIONS = [
  { label: "Wedding", value: "an Indian wedding sangeet" },
  { label: "Coffee Date", value: "a casual coffee date" },
  { label: "Job Interview", value: "a job interview" },
  { label: "College Fest", value: "a college fest evening" },
  { label: "Brunch", value: "a Sunday brunch with friends" },
  { label: "Exam Day", value: "a comfortable exam day on campus" },
  { label: "Party", value: "a night out clubbing" },
  { label: "Travel", value: "a long flight and travel day" },
];

export default function Plan() {
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const run = async (occ) => {
    const value = occ || occasion.trim();
    if (!value) return toast.error("Pick an occasion");
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post("/plan", {
        occasion: value,
        budget: budget ? parseInt(budget, 10) : null,
      });
      setResult(data);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Planner is warming up, try again");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-10 mb-10">
        <div className="md:col-span-7">
          <div className="overline text-neutral-500">Occasion planner</div>
          <h1 className="editorial-heading text-5xl mt-2">
            What are you dressing <em className="italic text-orange-600">for</em>?
          </h1>
          <p className="text-neutral-600 mt-3 max-w-lg text-sm">
            Tell us the occasion — we'll assemble a full outfit from your closet and suggest the missing pieces.
          </p>

          <div className="mt-8 flex flex-wrap gap-2" data-testid="occasion-chips">
            {OCCASIONS.map((o) => (
              <button
                key={o.value}
                data-testid={`occ-${o.label.toLowerCase().replace(/\s/g, '-')}`}
                onClick={() => { setOccasion(o.value); run(o.value); }}
                disabled={loading}
                className="px-4 py-2 rounded-full border border-neutral-300 text-sm hover:border-black hover:bg-black hover:text-white transition-colors duration-200 disabled:opacity-50"
              >
                {o.label}
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Label>Or type your own</Label>
              <Input
                data-testid="occ-custom"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                placeholder="A destination beach wedding..."
                className="mt-1"
              />
            </div>
            <div>
              <Label>Budget (₹, optional)</Label>
              <Input
                data-testid="occ-budget"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                type="number"
                placeholder="5000"
                className="mt-1"
              />
            </div>
          </div>

          <Button
            data-testid="occ-plan-btn"
            onClick={() => run()}
            disabled={loading}
            className="mt-4 rounded-full bg-black hover:bg-orange-600 transition-colors duration-200 h-11 px-6"
          >
            <Wand2 className="w-4 h-4 mr-2" />
            {loading ? "Assembling your look…" : "Plan my outfit"}
          </Button>
        </div>

        <div className="md:col-span-5">
          <div className="rounded-lg overflow-hidden aspect-[4/3]">
            <img
              src="https://images.unsplash.com/photo-1778395570818-ea5c7dd6d239?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200"
              alt="Occasion"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {loading && (
        <div className="border rounded-lg p-8 text-center text-neutral-500 animate-pulse" data-testid="occ-loading">
          <Sparkles className="w-6 h-6 mx-auto mb-2 text-orange-500" />
          Curating the perfect outfit for "{occasion}"...
        </div>
      )}

      {result && (
        <div className="space-y-12 fade-up" data-testid="occ-result">
          <div className="bg-[#0F0F0F] text-white rounded-lg p-6 noise-bg">
            <div className="overline text-orange-400 flex items-center gap-2"><Sparkles className="w-3 h-3" /> Stylist's note</div>
            <p className="mt-3 text-lg font-serif italic leading-snug">"{result.style_note}"</p>
          </div>

          {result.closet.length > 0 && (
            <section>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <div className="overline text-neutral-500">From your closet</div>
                  <h2 className="editorial-heading text-3xl mt-1">Wear what you already own</h2>
                </div>
                <Link to="/closet" className="text-sm underline text-neutral-600 hover:text-orange-600">View closet →</Link>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10">
                {result.closet.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            </section>
          )}

          {result.suggestions.length > 0 && (
            <section>
              <div className="mb-4">
                <div className="overline text-neutral-500">To complete the look</div>
                <h2 className="editorial-heading text-3xl mt-1">Add these pieces</h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10">
                {result.suggestions.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            </section>
          )}

          {result.closet.length === 0 && result.suggestions.length === 0 && (
            <div className="text-center py-16 text-neutral-500">
              The stylist couldn't find matches. Try a different occasion.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
