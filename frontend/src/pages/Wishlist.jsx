import { useEffect, useState } from "react";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";

export default function Wishlist() {
  const [items, setItems] = useState([]);
  const load = () => api.get("/wishlist").then(({ data }) => setItems(data));
  useEffect(() => { load(); }, []);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-10">
        <div className="overline text-neutral-500">Saved</div>
        <h1 className="editorial-heading text-5xl mt-2">Your wishlist</h1>
      </div>
      {items.length === 0 ? (
        <div className="text-center py-24 border rounded-lg">
          <Heart className="w-10 h-10 mx-auto text-neutral-300" />
          <p className="mt-4 text-neutral-500">Nothing saved yet.</p>
          <Link to="/shop" data-testid="wishlist-empty-cta" className="underline mt-2 inline-block">Explore the edit →</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10" data-testid="wishlist-grid">
          {items.map((p) => <ProductCard key={p.id} product={p} onWishlistChanged={load} />)}
        </div>
      )}
    </div>
  );
}
