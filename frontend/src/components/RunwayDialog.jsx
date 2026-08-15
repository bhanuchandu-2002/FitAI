import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, Play, Pause } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";

export default function RunwayDialog({ open, onOpenChange, product }) {
  const [frames, setFrames] = useState([]);
  const [busy, setBusy] = useState(false);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const timer = useRef(null);

  useEffect(() => {
    if (!open) {
      setFrames([]); setIdx(0);
      if (timer.current) clearInterval(timer.current);
    }
  }, [open]);

  useEffect(() => {
    if (frames.length > 0 && playing) {
      timer.current = setInterval(() => setIdx((i) => (i + 1) % frames.length), 900);
      return () => clearInterval(timer.current);
    }
  }, [frames, playing]);

  const generate = async () => {
    setBusy(true);
    setFrames([]);
    try {
      const { data } = await api.post(`/runway/${product.id}`);
      setFrames(data.frames || []);
      setPlaying(true);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Runway failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden bg-[#0F0F0F] text-white border-white/10">
        <DialogHeader className="p-6 border-b border-white/10">
          <DialogTitle className="editorial-heading text-3xl flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-orange-400" /> Live Runway
          </DialogTitle>
          <DialogDescription className="text-white/60">
            {product?.name} — see the outfit in motion, not just stills.
          </DialogDescription>
        </DialogHeader>

        <div className="p-6">
          <div className="relative aspect-[3/4] max-w-md mx-auto rounded-md overflow-hidden bg-white/5 border border-white/10">
            {busy ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center animate-pulse">
                <Sparkles className="w-8 h-8 text-orange-500 mb-3" />
                <p className="text-sm text-white/60">Rendering runway frames...</p>
                <p className="text-xs text-white/40 mt-1">Takes ~60-90s for 4 frames</p>
              </div>
            ) : frames.length > 0 ? (
              <>
                {frames.map((f, i) => (
                  <img
                    key={i}
                    src={f.image}
                    alt={f.pose}
                    data-testid={`runway-frame-${i}`}
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${i === idx ? "opacity-100" : "opacity-0"}`}
                  />
                ))}
                <div className="absolute bottom-3 left-3 glass-dark rounded-full px-3 py-1 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                  <span className="font-mono text-[10px] uppercase tracking-wider">{frames[idx]?.pose}</span>
                </div>
                <div className="absolute bottom-3 right-3 flex gap-1">
                  {frames.map((_, i) => (
                    <div key={i} className={`w-1.5 h-1.5 rounded-full ${i === idx ? "bg-orange-500" : "bg-white/30"}`} />
                  ))}
                </div>
              </>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <p className="text-sm text-white/40 text-center px-6">Tap generate to render your runway loop.</p>
              </div>
            )}
          </div>

          <div className="flex gap-2 mt-5 justify-center">
            <Button
              data-testid="runway-generate"
              onClick={generate}
              disabled={busy}
              className="rounded-full bg-orange-500 hover:bg-orange-600 transition-colors duration-200 h-11 px-6"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              {busy ? "Rendering..." : (frames.length > 0 ? "Regenerate" : "Generate runway")}
            </Button>
            {frames.length > 0 && (
              <Button
                data-testid="runway-toggle-play"
                variant="outline"
                onClick={() => setPlaying((p) => !p)}
                className="rounded-full border-white/20 hover:bg-white hover:text-black transition-colors duration-200 h-11"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
