import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

const STYLES = ["minimal", "streetwear", "y2k", "preppy", "party", "workwear", "cozy", "sporty"];
const COLORS = ["black", "white", "beige", "olive", "sage", "navy", "burgundy", "champagne", "khaki"];
const BRANDS = ["Zara", "H&M", "Uniqlo", "Nike", "Levi's", "Coach", "Mango", "Urban Outfitters"];

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [p, setP] = useState(user?.body_profile || {});
  const [saving, setSaving] = useState(false);

  const toggle = (list, key, value) => {
    const arr = list || [];
    const has = arr.includes(value);
    setP({ ...p, [key]: has ? arr.filter((x) => x !== value) : [...arr, value] });
  };

  const save = async () => {
    setSaving(true);
    try {
      await updateProfile(p);
      toast.success("Profile updated — recommendations refreshed");
    } catch { toast.error("Failed to save"); }
    finally { setSaving(false); }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <div className="mb-10">
        <div className="overline text-neutral-500">Your data</div>
        <h1 className="editorial-heading text-5xl mt-2">Style profile</h1>
        <p className="text-neutral-600 mt-2 text-sm">Better measurements = sharper recommendations.</p>
      </div>

      <div className="space-y-10">
        {/* Body */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <div className="overline text-neutral-500 mb-3">Body</div>
          </div>
          <div>
            <Label>Gender</Label>
            <Select value={p.gender || ""} onValueChange={(v) => setP({ ...p, gender: v })}>
              <SelectTrigger data-testid="profile-gender" className="mt-1"><SelectValue placeholder="Choose" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="women">Women</SelectItem>
                <SelectItem value="men">Men</SelectItem>
                <SelectItem value="unisex">Non-binary</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Height (cm)</Label>
            <Input data-testid="profile-height" type="number" value={p.height_cm || ""} onChange={(e) => setP({ ...p, height_cm: parseFloat(e.target.value) || null })} className="mt-1" />
          </div>
          <div>
            <Label>Weight (kg)</Label>
            <Input data-testid="profile-weight" type="number" value={p.weight_kg || ""} onChange={(e) => setP({ ...p, weight_kg: parseFloat(e.target.value) || null })} className="mt-1" />
          </div>
          <div>
            <Label>Bust / Chest (cm)</Label>
            <Input data-testid="profile-bust" type="number" value={p.bust_cm || ""} onChange={(e) => setP({ ...p, bust_cm: parseFloat(e.target.value) || null })} className="mt-1" />
          </div>
          <div>
            <Label>Waist (cm)</Label>
            <Input data-testid="profile-waist" type="number" value={p.waist_cm || ""} onChange={(e) => setP({ ...p, waist_cm: parseFloat(e.target.value) || null })} className="mt-1" />
          </div>
          <div>
            <Label>Hip (cm)</Label>
            <Input type="number" value={p.hip_cm || ""} onChange={(e) => setP({ ...p, hip_cm: parseFloat(e.target.value) || null })} className="mt-1" />
          </div>
          <div>
            <Label>Shoe Size (UK/EU)</Label>
            <Input data-testid="profile-shoe" type="number" step="0.5" value={p.shoe_size || ""} onChange={(e) => setP({ ...p, shoe_size: parseFloat(e.target.value) || null })} className="mt-1" />
          </div>
        </section>

        {/* Style */}
        <section>
          <div className="overline text-neutral-500 mb-3">Style preferences</div>
          <div className="flex flex-wrap gap-2">
            {STYLES.map((s) => {
              const on = (p.style_prefs || []).includes(s);
              return (
                <button key={s} data-testid={`style-${s}`} onClick={() => toggle(p.style_prefs, "style_prefs", s)}
                  className={`px-4 py-2 rounded-full border text-sm transition-colors duration-200 capitalize ${on ? "bg-black text-white border-black" : "border-neutral-300 hover:border-black"}`}>
                  {s}
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="overline text-neutral-500 mb-3">Favourite colors</div>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => {
              const on = (p.fav_colors || []).includes(c);
              return (
                <button key={c} data-testid={`color-${c}`} onClick={() => toggle(p.fav_colors, "fav_colors", c)}
                  className={`px-4 py-2 rounded-full border text-sm transition-colors duration-200 capitalize ${on ? "bg-black text-white border-black" : "border-neutral-300 hover:border-black"}`}>
                  {c}
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="overline text-neutral-500 mb-3">Favourite brands</div>
          <div className="flex flex-wrap gap-2">
            {BRANDS.map((b) => {
              const on = (p.fav_brands || []).includes(b);
              return (
                <button key={b} data-testid={`brand-${b}`} onClick={() => toggle(p.fav_brands, "fav_brands", b)}
                  className={`px-4 py-2 rounded-full border text-sm transition-colors duration-200 ${on ? "bg-black text-white border-black" : "border-neutral-300 hover:border-black"}`}>
                  {b}
                </button>
              );
            })}
          </div>
        </section>

        <Button data-testid="profile-save" onClick={save} disabled={saving} className="h-12 px-8 rounded-full bg-black hover:bg-orange-600 transition-colors duration-200">
          {saving ? "Saving..." : "Save profile"}
        </Button>
      </div>
    </div>
  );
}
