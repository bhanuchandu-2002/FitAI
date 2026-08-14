import { useEffect, useState } from "react";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { useAuth } from "@/context/AuthContext";
import { Link } from "react-router-dom";
import { Cloud, CloudRain, Sun, Wind, MapPin, Sparkles } from "lucide-react";

export default function Feed() {
  const { user } = useAuth();
  const [recs, setRecs] = useState([]);
  const [trending, setTrending] = useState([]);
  const [weather, setWeather] = useState(null);
  const [weatherItems, setWeatherItems] = useState([]);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    api.get("/products/trending").then(({ data }) => setTrending(data));
    if (user) api.get("/recommendations").then(({ data }) => setRecs(data));
  }, [user]);

  const useLocation = () => {
    if (!("geolocation" in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { data } = await api.get("/weather/feed", {
            params: { lat: pos.coords.latitude, lon: pos.coords.longitude },
          });
          setWeather({ ...data.weather, tags: data.climate_tags });
          setWeatherItems(data.items);
        } catch {}
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 6000 }
    );
  };

  const wIcon = () => {
    if (!weather) return <Cloud className="w-4 h-4" />;
    const t = weather.temp_c || 22;
    if (weather.precipitation > 0.2) return <CloudRain className="w-4 h-4" />;
    if (t >= 25) return <Sun className="w-4 h-4" />;
    return <Cloud className="w-4 h-4" />;
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      {user && (
        <section className="mb-16">
          <div className="mb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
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
            <button
              onClick={useLocation}
              disabled={locating}
              data-testid="feed-weather-btn"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-black/20 hover:bg-black hover:text-white transition-colors duration-200 text-sm"
            >
              {wIcon()}
              {weather ? (
                <span>{Math.round(weather.temp_c)}°C · {weather.tags?.[0]}</span>
              ) : (
                <><MapPin className="w-3.5 h-3.5" /> {locating ? "Locating…" : "Use my weather"}</>
              )}
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10" data-testid="feed-recs">
            {recs.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {weather && weatherItems.length > 0 && (
        <section className="mb-16 fade-up" data-testid="feed-weather-section">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <div className="overline text-neutral-500 flex items-center gap-2">
                <Sparkles className="w-3 h-3 text-orange-500" /> Right for the weather
              </div>
              <h2 className="editorial-heading text-4xl mt-2">
                {Math.round(weather.temp_c)}°C — dress it right
              </h2>
              <div className="text-sm text-neutral-500 mt-1 flex items-center gap-3">
                {weather.wind_kph !== undefined && <span><Wind className="w-3 h-3 inline mr-1" /> {Math.round(weather.wind_kph)} kph</span>}
                {weather.tags?.length > 0 && <span>· suggests {weather.tags.slice(0, 3).join(", ")}</span>}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10">
            {weatherItems.map((p) => <ProductCard key={p.id} product={p} />)}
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
