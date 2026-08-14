import { useEffect, useState } from "react";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { useAuth } from "@/context/AuthContext";
import { Link } from "react-router-dom";

export default function Feed() {
  const { user } = useAuth();
  const [recs, setRecs] = useState([]);
  const [trending, setTrending] = useState([]);

  useEffect(() => {
    api.get("/products/trending").then(({ data }) => setTrending(data));
    if (user) api.get("/recommendations").then(({ data }) => setRecs(data));
  }, [user]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      {user && (
        <section className="mb-16">
          <div className="mb-6">
            <div className="overline text-neutral-500">Curated by AI</div>
            <h1 className="editorial-heading text-5xl mt-2">
              For <em className="italic text-orange-600">{user.name.split(" ")[0]}</em>
            </h1>
            <p className="text-neutral-600 mt-2 text-sm">
              {recs.length > 0
                ? `Top ${recs.length} picks ranked by your style, body, and taste.`
                : "Complete your profile for better recommendations."}
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10" data-testid="feed-recs">
            {recs.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      <section>
        <div className="mb-6">
          <div className="overline text-neutral-500">Right now</div>
          <h2 className="editorial-heading text-4xl mt-2">Trending on campus</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10">
          {trending.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {!user && (
        <div className="mt-16 text-center border-t pt-16">
          <p className="text-neutral-600">Log in for personalised confidence scores on every piece.</p>
          <Link to="/register" data-testid="feed-signup" className="underline mt-4 inline-block">Create your style profile →</Link>
        </div>
      )}
    </div>
  );
}
