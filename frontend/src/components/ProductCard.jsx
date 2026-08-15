import { Link } from "react-router-dom";
import { Heart, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import api from "@/lib/api";
import { toast } from "sonner";
import EcoBadge from "@/components/EcoBadge";

export default function ProductCard({ product, onWishlistChanged }) {
  const conf = product.ai?.score;
  const addWish = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/wishlist/${product.id}`);
      toast.success("Added to wishlist");
      onWishlistChanged?.();
    } catch {
      toast.error("Log in to save items");
    }
  };

  return (
    <Link
      to={`/product/${product.id}`}
      data-testid={`product-card-${product.id}`}
      className="group relative block"
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-neutral-100 rounded-md">
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {conf !== undefined && (
          <div className="absolute top-3 left-3 glass px-2.5 py-1 rounded-full flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span className="font-mono text-[10px] font-medium">{conf}% MATCH</span>
          </div>
        )}
        {product.eco_rating && (
          <div className="absolute bottom-3 left-3">
            <EcoBadge rating={product.eco_rating} score={product.eco_score} compact />
          </div>
        )}
        <button
          onClick={addWish}
          data-testid={`wishlist-btn-${product.id}`}
          className="absolute top-3 right-3 w-9 h-9 rounded-full glass flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-white"
          aria-label="Add to wishlist"
        >
          <Heart className="w-4 h-4" />
        </button>
      </div>
      <div className="mt-3 space-y-1">
        <div className="overline text-neutral-500">{product.brand}</div>
        <div className="text-sm font-medium truncate">{product.name}</div>
        <div className="flex items-center justify-between">
          <div className="text-sm font-mono">₹{product.price.toLocaleString("en-IN")}</div>
          {(product.eco_rating === "D" || product.eco_rating === "E") && (
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-mono">
              <Leaf className="w-3 h-3" /> greener?
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
