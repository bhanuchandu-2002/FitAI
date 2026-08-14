import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Sparkles, Upload, CheckCircle2, Loader2, RotateCcw, Check } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

const BODY_TYPES = [
  { key: "slim", label: "Slim" },
  { key: "lean", label: "Lean" },
  { key: "average", label: "Average" },
  { key: "athletic", label: "Athletic" },
  { key: "rectangle", label: "Rectangle" },
  { key: "trapezoid", label: "Trapezoid" },
  { key: "inverted", label: "Inverted Triangle" },
  { key: "muscular", label: "Muscular" },
  { key: "stocky", label: "Stocky" },
  { key: "round", label: "Round" },
  { key: "plus", label: "Plus Size" },
];

const PHOTO_KINDS = [
  { key: "face", label: "Face Photo", hint: "Front-facing clear face photo" },
  { key: "full_body", label: "Full Body Photo", hint: "Front-facing full body photo" },
  { key: "side", label: "Side Photo (Optional)", hint: "Side view for better body accuracy" },
  { key: "back", label: "Back Photo (Optional)", hint: "Back view for silhouette" },
];

const STEPS = ["Upload Photos", "AI Processing", "Review & Customize", "Save Avatar"];

export default function AvatarBuilder() {
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState({ photos: {}, avatar: null, body_config: null });
  const [bodyType, setBodyType] = useState("athletic");
  const [bodySize, setBodySize] = useState("Medium");
  const [height, setHeight] = useState(175);
  const [building, setBuilding] = useState(false);
  const [face, setFace] = useState({ face_width: 52, jawline: 48, cheekbones: 60, nose_width: 50, eye_size: 52, mouth_width: 48 });

  const load = () => api.get("/avatar/status").then(({ data }) => setStatus(data));
  useEffect(() => { load(); }, []);

  const uploadPhoto = async (kind, file) => {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    try {
      await api.post(`/avatar/photos/${kind}`, form, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success(`${kind.replace("_", " ")} uploaded`);
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Upload failed");
    }
  };

  const build = async () => {
    if (!status.photos.face && !status.photos.full_body) {
      toast.error("Please upload at least a face or full-body photo");
      return;
    }
    setStep(1);
    setBuilding(true);
    try {
      const { data } = await api.post("/avatar/build", {
        body_type: bodyType, body_size: bodySize, height_cm: height, face_settings: face,
      });
      setStatus((s) => ({ ...s, avatar: data.image }));
      setStep(2);
      toast.success("Avatar built");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Build failed");
      setStep(0);
    } finally {
      setBuilding(false);
    }
  };

  const saveAndFinish = async () => {
    setStep(3);
    await api.post("/avatar/config", { body_type: bodyType, body_size: bodySize, height_cm: height, face_settings: face });
    toast.success("Avatar saved — ready to try-on");
    setTimeout(() => nav("/bag"), 800);
  };

  const uploadedCount = Object.values(status.photos).filter(Boolean).length;

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="overline text-neutral-500">Personalization</div>
          <h1 className="editorial-heading text-5xl mt-1 flex items-center gap-3">
            Create Your Avatar <Sparkles className="w-6 h-6 text-orange-500" />
          </h1>
          <p className="text-neutral-600 mt-2 text-sm">Upload photos and let FitAI build your personalized try-on avatar.</p>
        </div>
      </div>

      {/* Steps */}
      <div className="flex items-center gap-4 mb-8 flex-wrap" data-testid="avatar-steps">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono ${
              i < step ? "bg-emerald-500 text-white" : i === step ? "bg-black text-white" : "bg-neutral-200 text-neutral-500"
            }`}>
              {i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
            </div>
            <span className={`text-sm ${i === step ? "font-medium" : "text-neutral-500"}`}>{s}</span>
            {i < STEPS.length - 1 && <span className="text-neutral-300 mx-1">—</span>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload column */}
        <div className="lg:col-span-3 border rounded-lg p-5 bg-white">
          <div className="overline text-neutral-500 mb-3">Upload your photos</div>
          <div className="space-y-3">
            {PHOTO_KINDS.map((k) => (
              <label key={k.key} className="block cursor-pointer" data-testid={`avatar-upload-${k.key}`}>
                <div className="flex items-center gap-3 p-3 border rounded-md hover:border-black transition-colors duration-200">
                  <div className="w-12 h-12 rounded bg-neutral-100 flex items-center justify-center overflow-hidden shrink-0">
                    {status.photos[k.key] ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Upload className="w-4 h-4 text-neutral-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{k.label}</div>
                    <div className="text-xs text-neutral-500 truncate">{k.hint}</div>
                  </div>
                </div>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadPhoto(k.key, e.target.files?.[0])} />
              </label>
            ))}
          </div>
          <div className="mt-5 p-3 rounded-md bg-neutral-50 text-xs text-neutral-600">
            <div className="font-medium mb-1">Photo Guidelines</div>
            <ul className="space-y-1 text-neutral-500">
              <li>· Good lighting and clarity</li>
              <li>· Stand naturally</li>
              <li>· Wear fitted clothes</li>
              <li>· Full body visible in frame</li>
            </ul>
          </div>
        </div>

        {/* Preview column */}
        <div className="lg:col-span-5">
          <div className="rounded-lg border bg-white p-6 aspect-[4/5] flex items-center justify-center relative overflow-hidden">
            {building ? (
              <div className="text-center">
                <Loader2 className="w-8 h-8 animate-spin text-orange-500 mx-auto" />
                <p className="text-sm text-neutral-500 mt-3">Rendering your avatar…</p>
                <p className="text-xs text-neutral-400 mt-1">Can take 15–30s</p>
              </div>
            ) : status.avatar ? (
              <img src={status.avatar} alt="Your avatar" className="w-full h-full object-cover rounded-md" data-testid="avatar-preview" />
            ) : (
              <div className="text-center text-neutral-400">
                <div className="w-16 h-16 rounded-full bg-neutral-100 mx-auto mb-3 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-neutral-400" />
                </div>
                <p className="text-sm">Upload photos and pick a body type,<br/>then hit build.</p>
              </div>
            )}
          </div>
          {status.avatar && (
            <Button
              variant="outline"
              onClick={build}
              disabled={building}
              data-testid="avatar-rebuild"
              className="mt-3 w-full rounded-full border-black/20 hover:bg-black hover:text-white transition-colors duration-200"
            >
              <RotateCcw className="w-4 h-4 mr-2" /> Rebuild
            </Button>
          )}
        </div>

        {/* Body profile column */}
        <div className="lg:col-span-4 border rounded-lg p-5 bg-white space-y-6">
          <div>
            <div className="overline text-neutral-500 mb-3">Body Profile</div>
            <p className="text-xs text-neutral-500 mb-3">Choose your body structure</p>
            <div className="grid grid-cols-3 gap-2">
              {BODY_TYPES.map((b) => (
                <button
                  key={b.key}
                  data-testid={`bodytype-${b.key}`}
                  onClick={() => setBodyType(b.key)}
                  className={`aspect-square rounded-md border text-xs p-2 flex flex-col items-center justify-center transition-colors duration-200 ${
                    bodyType === b.key ? "border-orange-500 bg-orange-500/10 text-orange-700" : "border-neutral-200 hover:border-black"
                  }`}
                >
                  <div className="w-6 h-8 bg-neutral-300 rounded-sm mb-1" />
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm">Height</span>
              <span className="font-mono text-sm">{height} cm</span>
            </div>
            <Slider min={140} max={210} step={1} value={[height]} onValueChange={(v) => setHeight(v[0])} data-testid="avatar-height" />
          </div>

          <div>
            <div className="text-sm mb-2">Body Size</div>
            <div className="grid grid-cols-3 gap-2">
              {["Small", "Medium", "Large"].map((s) => (
                <button
                  key={s}
                  data-testid={`bodysize-${s.toLowerCase()}`}
                  onClick={() => setBodySize(s)}
                  className={`py-2 rounded-md border text-sm transition-colors duration-200 ${
                    bodySize === s ? "border-orange-500 bg-orange-500/10 text-orange-700" : "border-neutral-200 hover:border-black"
                  }`}
                >{s}</button>
              ))}
            </div>
          </div>

          <details className="text-sm">
            <summary className="cursor-pointer text-neutral-600 hover:text-black">Advanced face adjustments</summary>
            <div className="mt-3 space-y-3">
              {Object.entries(face).map(([k, v]) => (
                <div key={k}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="capitalize">{k.replace("_", " ")}</span>
                    <span className="font-mono">{v}</span>
                  </div>
                  <Slider min={20} max={80} step={1} value={[v]} onValueChange={(nv) => setFace({ ...face, [k]: nv[0] })} />
                </div>
              ))}
            </div>
          </details>

          {step < 2 ? (
            <Button
              data-testid="avatar-build"
              onClick={build}
              disabled={building || uploadedCount === 0}
              className="w-full h-11 rounded-full bg-orange-500 hover:bg-orange-600 transition-colors duration-200"
            >
              {building ? "Building..." : (uploadedCount === 0 ? "Upload a photo first" : "Build my avatar")}
            </Button>
          ) : (
            <Button
              data-testid="avatar-save"
              onClick={saveAndFinish}
              className="w-full h-11 rounded-full bg-black hover:bg-orange-600 transition-colors duration-200"
            >
              Save & continue to bag
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
