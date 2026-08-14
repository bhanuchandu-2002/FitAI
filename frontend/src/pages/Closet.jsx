import { useEffect, useState } from "react";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { Shirt } from "lucide-react";
import { Link } from "react-router-dom";

export default function Closet() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    api.get("/closet").then(({ data }) => setItems(data));
  }, []);

  const byCat = items.reduce((acc, p) => {
    (acc[p.category] = acc[p.category] || []).push(p);
    return acc;
  }, {});

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-10 mb-10">
        <div className="md:col-span-7">
          <div className="overline text-neutral-500">Your digital wardrobe</div>
          <h1 className="editorial-heading text-5xl mt-2">AI Closet</h1>
          <p className="text-neutral-600 mt-3 max-w-lg">
            Everything you own — organised, analysed, and ready to be re-styled into fresh outfits.
          </p>
          <div className="mt-6 flex gap-8 font-mono">
            <div><div className="text-3xl">{items.length}</div><div className="overline text-neutral-500">Pieces</div></div>
            <div><div className="text-3xl">{Object.keys(byCat).length}</div><div className="overline text-neutral-500">Categories</div></div>
          </div>
        </div>
        <div className="md:col-span-5">
          <div className="aspect-[4/3] rounded-lg overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1551232864-3f0890e580d9?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200"
              alt="Closet"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-24 border rounded-lg">
          <Shirt className="w-10 h-10 mx-auto text-neutral-300" />
          <p className="mt-4 text-neutral-500">Your closet is empty.</p>
          <Link to="/shop" data-testid="closet-empty-cta" className="underline mt-2 inline-block">Start adding pieces →</Link>
        </div>
      ) : (
        Object.entries(byCat).map(([cat, prods]) => (
          <section key={cat} className="mb-16">
            <h2 className="editorial-heading text-3xl mb-6">{cat}</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10">
              {prods.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
