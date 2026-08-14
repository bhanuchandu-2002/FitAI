import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, Upload, User } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";

export default function TryOnDialog({ open, onOpenChange, product }) {
  const [twin, setTwin] = useState({ has_avatar: false, has_selfie: false, avatar: null });
  const [tryOnImg, setTryOnImg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [useSelfie, setUseSelfie] = useState(false);

  useEffect(() => {
    if (open) {
      setTryOnImg(null);
      api.get("/twin/avatar").then(({ data }) => setTwin(data));
    }
  }, [open]);

  const genAvatar = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/twin/avatar");
      setTwin({ ...twin, has_avatar: true, avatar: data.image });
      toast.success("Avatar generated");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to generate avatar");
    } finally {
      setBusy(false);
    }
  };

  const uploadSelfie = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", f);
      await api.post("/twin/selfie", form, { headers: { "Content-Type": "multipart/form-data" } });
      setTwin({ ...twin, has_selfie: true });
      setUseSelfie(true);
      toast.success("Selfie uploaded");
    } catch {
      toast.error("Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const runTryOn = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/twin/tryon/${product.id}`, null, {
        params: { use_selfie: useSelfie },
      });
      setTryOnImg(data.image);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Try-on failed");
    } finally {
      setBusy(false);
    }
  };

  const canTryOn = useSelfie ? twin.has_selfie : twin.has_avatar;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden bg-[#0F0F0F] text-white border-white/10">
        <DialogHeader className="p-6 border-b border-white/10">
          <DialogTitle className="editorial-heading text-3xl flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-orange-400" /> Digital Twin Preview
          </DialogTitle>
          <DialogDescription className="text-white/60">
            See how {product?.name} looks on you — powered by Nano Banana.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="p-6 border-r border-white/10">
            <div className="overline text-white/50 mb-3">Your model</div>
            <div className="flex gap-2 mb-4">
              <button
                data-testid="twin-mode-avatar"
                onClick={() => setUseSelfie(false)}
                className={`flex-1 py-2 px-3 rounded-md border text-sm transition-colors duration-200 ${!useSelfie ? "bg-white text-black border-white" : "border-white/20 hover:border-white"}`}
              >
                Style Avatar
              </button>
              <button
                data-testid="twin-mode-selfie"
                onClick={() => setUseSelfie(true)}
                className={`flex-1 py-2 px-3 rounded-md border text-sm transition-colors duration-200 ${useSelfie ? "bg-white text-black border-white" : "border-white/20 hover:border-white"}`}
              >
                My Selfie
              </button>
            </div>

            {!useSelfie ? (
              twin.avatar ? (
                <img src={twin.avatar} alt="avatar" className="w-full aspect-[3/4] object-cover rounded-md" />
              ) : (
                <div className="aspect-[3/4] rounded-md border border-white/10 border-dashed flex flex-col items-center justify-center p-6 text-center">
                  <User className="w-8 h-8 text-white/40 mb-2" />
                  <p className="text-sm text-white/60">Generate a style avatar from your body profile</p>
                  <Button data-testid="twin-gen-avatar" disabled={busy} onClick={genAvatar} className="mt-4 rounded-full bg-white text-black hover:bg-orange-400">
                    {busy ? "Generating..." : "Generate Avatar"}
                  </Button>
                </div>
              )
            ) : (
              twin.has_selfie ? (
                <div className="aspect-[3/4] rounded-md border border-white/10 flex flex-col items-center justify-center p-6 text-center bg-white/5">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center mb-3">
                    <User className="w-6 h-6 text-emerald-400" />
                  </div>
                  <p className="text-sm">Selfie on file — ready to try on.</p>
                  <label className="mt-4 text-xs underline cursor-pointer text-white/60">
                    Replace selfie
                    <input type="file" accept="image/*" onChange={uploadSelfie} className="hidden" data-testid="twin-selfie-replace" />
                  </label>
                </div>
              ) : (
                <label className="aspect-[3/4] rounded-md border border-white/10 border-dashed flex flex-col items-center justify-center p-6 text-center cursor-pointer hover:border-white/40">
                  <Upload className="w-8 h-8 text-white/40 mb-2" />
                  <p className="text-sm text-white/60">Upload a full-body selfie</p>
                  <p className="text-xs text-white/40 mt-1">JPG/PNG, max 5MB</p>
                  <input type="file" accept="image/*" onChange={uploadSelfie} className="hidden" data-testid="twin-selfie-upload" />
                </label>
              )
            )}
          </div>

          <div className="p-6">
            <div className="overline text-white/50 mb-3">Try-on preview</div>
            {tryOnImg ? (
              <img src={tryOnImg} alt="try-on" className="w-full aspect-[3/4] object-cover rounded-md" data-testid="twin-result" />
            ) : (
              <div className="aspect-[3/4] rounded-md border border-white/10 flex items-center justify-center bg-white/5">
                <p className="text-sm text-white/40 px-6 text-center">Your try-on will appear here.</p>
              </div>
            )}
            <Button
              data-testid="twin-run"
              disabled={busy || !canTryOn}
              onClick={runTryOn}
              className="w-full mt-4 h-11 rounded-full bg-orange-500 hover:bg-orange-600 transition-colors duration-200"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              {busy ? "Rendering..." : "Try It On"}
            </Button>
            <p className="text-xs text-white/40 mt-2 text-center">
              First render can take ~15–30 seconds.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
