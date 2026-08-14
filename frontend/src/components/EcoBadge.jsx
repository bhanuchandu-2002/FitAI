import { Leaf } from "lucide-react";

const COLORS = {
  A: { bg: "bg-emerald-500", text: "text-white", label: "Great" },
  B: { bg: "bg-lime-500", text: "text-black", label: "Good" },
  C: { bg: "bg-amber-500", text: "text-black", label: "OK" },
  D: { bg: "bg-orange-500", text: "text-white", label: "Poor" },
  E: { bg: "bg-red-600", text: "text-white", label: "Bad" },
};

export default function EcoBadge({ rating, score, compact = false }) {
  if (!rating) return null;
  const c = COLORS[rating] || COLORS.C;
  if (compact) {
    return (
      <div className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${c.bg} ${c.text}`} title={`Eco ${rating} · ${score}/100`}>
        <Leaf className="w-2.5 h-2.5" />
        <span className="font-mono text-[10px] font-bold">{rating}</span>
      </div>
    );
  }
  return (
    <div className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${c.bg} ${c.text}`}>
      <Leaf className="w-3.5 h-3.5" />
      <span className="font-mono text-xs font-bold">Eco {rating}</span>
      <span className="text-xs opacity-80">· {c.label}</span>
    </div>
  );
}
