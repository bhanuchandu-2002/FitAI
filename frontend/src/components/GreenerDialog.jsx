import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import { Leaf, ArrowRight } from "lucide-react";
import EcoBadge from "@/components/EcoBadge";

export default function GreenerDialog({ open, onOpenChange, productId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    if (open && productId) {
      api.get(`/products/${productId}/greener`).then(({ data }) => setData(data));
    } else {
      setData(null);
    }
  }, [open, productId]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="editorial-heading text-3xl flex items-center gap-2">
            <Leaf className="w-5 h-5 text-emerald-600" /> Swap for greener
          </DialogTitle>
          <DialogDescription>
            Similar pieces in the same category with a stronger eco rating.
          </DialogDescription>
        </DialogHeader>

        {!data ? (
          <div className="py-12 text-center text-neutral-500 text-sm">Finding alternatives…</div>
        ) : data.greener.length === 0 ? (
          <div className="py-12 text-center text-neutral-500 text-sm">
            No significantly greener alternatives in this category right now.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4" data-testid="greener-grid">
            {data.greener.map((p) => (
              <Link
                key={p.id}
                to={`/product/${p.id}`}
                onClick={() => onOpenChange(false)}
                className="group"
                data-testid={`greener-alt-${p.id}`}
              >
                <div className="aspect-[3/4] overflow-hidden rounded-md bg-neutral-100 relative">
                  <img src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute top-2 left-2">
                    <EcoBadge rating={p.eco_rating} score={p.eco_score} compact />
                  </div>
                </div>
                <div className="mt-2">
                  <div className="overline text-neutral-500 truncate">{p.brand}</div>
                  <div className="text-sm truncate">{p.name}</div>
                  <div className="text-sm font-mono">₹{p.price.toLocaleString("en-IN")}</div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {data && (
          <div className="border-t pt-4 mt-2 flex items-center justify-between text-sm text-neutral-600">
            <div className="flex items-center gap-2">
              <EcoBadge rating={data.original.eco_rating} score={data.original.eco_score} compact />
              <span>{data.original.name}</span>
            </div>
            <ArrowRight className="w-4 h-4 text-neutral-400" />
            <div className="text-emerald-600 font-medium">Choose A or B</div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
