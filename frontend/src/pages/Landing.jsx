import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Ruler, MessagesSquare, ShieldCheck } from "lucide-react";

export default function Landing() {
  return (
    <div className="bg-[#FAFAFA]">
      {/* HERO - Tetris Grid */}
      <section className="max-w-7xl mx-auto px-6 pt-12 pb-24">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-8 flex flex-col justify-between">
            <div className="overline text-neutral-500">FitAI · Commerce Decision Intelligence</div>
            <div>
              <h1 className="editorial-heading text-5xl sm:text-7xl lg:text-8xl mt-4">
                Shop with <em className="italic text-orange-600">confidence</em>,<br />
                not compromise.
              </h1>
              <p className="mt-6 max-w-xl text-neutral-600 text-lg">
                An AI decision layer that predicts your fit, matches your style,
                and explains why every recommendation lands right — before you buy.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/register">
                  <Button data-testid="hero-cta-primary" className="rounded-full bg-black hover:bg-orange-600 transition-colors duration-200 h-12 px-6">
                    Build my style profile <ArrowRight className="ml-2 w-4 h-4" />
                  </Button>
                </Link>
                <Link to="/shop">
                  <Button data-testid="hero-cta-secondary" variant="outline" className="rounded-full h-12 px-6 border-black/30">
                    Browse the edit
                  </Button>
                </Link>
              </div>
              <div className="mt-10 flex items-center gap-6 text-xs text-neutral-500">
                <div className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"/> 88% avg fit accuracy</div>
                <div className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"/> Explainable AI</div>
                <div className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"/> Zero-return goal</div>
              </div>
            </div>
          </div>

          <div className="md:col-span-4">
            <div className="relative aspect-[3/4] rounded-lg overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1778395570818-ea5c7dd6d239?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200"
                alt="Fashion Gen Z"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-4 left-4 right-4 glass rounded-md p-4">
                <div className="overline text-neutral-500">Meet Priya, 21</div>
                <p className="text-sm mt-1 font-medium">"FitAI cut my returns to zero. It just gets my vibe."</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature strip */}
      <section className="border-y bg-white">
        <div className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-4 gap-8">
          {[
            { icon: Sparkles, title: "Decision Intelligence", body: "Confidence scores on every product, personalised to your body and taste." },
            { icon: Ruler, title: "Size Prediction", body: "Brand-aware size mapping using your measurements + fit history." },
            { icon: MessagesSquare, title: "AI Stylist Chat", body: "A conversational stylist that answers 'what to wear' in seconds." },
            { icon: ShieldCheck, title: "Explainable AI", body: "See exactly why a piece is right for you — no black boxes." },
          ].map((f) => (
            <div key={f.title} className="space-y-3">
              <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center">
                <f.icon className="w-4 h-4" />
              </div>
              <h3 className="font-serif text-2xl">{f.title}</h3>
              <p className="text-sm text-neutral-600">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Dark AI Reveal */}
      <section className="bg-[#0F0F0F] text-white noise-bg">
        <div className="max-w-7xl mx-auto px-6 py-24 grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-5">
            <div className="overline text-orange-400">The AI Layer</div>
            <h2 className="editorial-heading text-5xl mt-4">From "will it fit?" to <em className="italic">"yes, obviously"</em>.</h2>
            <p className="mt-6 text-white/70">
              We fuse body intelligence, style intelligence, and brand-specific fit maps into
              a single confidence signal — so you spend less time second-guessing, more time slaying.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-6 font-mono">
              <div><div className="text-3xl">88%</div><div className="text-xs text-white/50 mt-1">FIT MATCH</div></div>
              <div><div className="text-3xl">92%</div><div className="text-xs text-white/50 mt-1">STYLE MATCH</div></div>
              <div><div className="text-3xl">-64%</div><div className="text-xs text-white/50 mt-1">RETURNS</div></div>
            </div>
          </div>
          <div className="md:col-span-7">
            <div className="rounded-lg overflow-hidden border border-white/10">
              <img
                src="https://images.unsplash.com/photo-1524351543168-8e38787614e9?crop=entropy&cs=srgb&fm=jpg&q=85&w=1600"
                alt="AI wireframe"
                className="w-full h-[420px] object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-6 py-24 text-center">
        <div className="overline text-neutral-500">Free during preview</div>
        <h2 className="editorial-heading text-5xl sm:text-6xl mt-4">Your closet, curated by AI.</h2>
        <p className="mt-4 text-neutral-600 max-w-xl mx-auto">
          Set up your style profile in 60 seconds and let the recommendations do the rest.
        </p>
        <Link to="/register">
          <Button data-testid="footer-cta" className="mt-8 rounded-full bg-black hover:bg-orange-600 h-12 px-8 transition-colors duration-200">
            Start now — it's free
          </Button>
        </Link>
      </section>
    </div>
  );
}
