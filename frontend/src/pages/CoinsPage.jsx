import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Coins, TrendingUp, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function CoinsPage() {
  const [data, setData] = useState({ balance: 0, log: [] });
  const [amount, setAmount] = useState("");
  const load = () => api.get("/coins").then(({ data }) => setData(data));
  useEffect(() => { load(); }, []);

  const redeem = async () => {
    const n = parseInt(amount, 10);
    if (!n || n <= 0) return;
    try {
      const { data } = await api.post("/coins/redeem", { amount: n });
      toast.success(`₹${data.discount_inr} discount earned`);
      setAmount("");
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Redeem failed");
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <div className="md:col-span-2 border rounded-lg p-6 bg-[#0F0F0F] text-white noise-bg">
          <div className="overline text-orange-400 flex items-center gap-2">
            <Coins className="w-3 h-3" /> Your balance
          </div>
          <div className="editorial-heading text-6xl mt-3" data-testid="coins-balance">{data.balance}</div>
          <div className="text-xs text-white/50 mt-1">FitAI coins · 1 coin = ₹1 off</div>
          <div className="mt-6 flex gap-2">
            <Input
              data-testid="coins-amount"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount to redeem"
              className="bg-white/5 border-white/20 text-white placeholder:text-white/30"
            />
            <Button
              data-testid="coins-redeem"
              onClick={redeem}
              disabled={!amount || parseInt(amount, 10) > data.balance}
              className="rounded-full bg-orange-500 hover:bg-orange-600 transition-colors duration-200 shrink-0"
            >
              Redeem
            </Button>
          </div>
        </div>
        <div className="border rounded-lg p-6">
          <div className="overline text-neutral-500 mb-3">How to earn</div>
          <ul className="text-sm space-y-2 text-neutral-700">
            <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-orange-500" /> +10 for logging today's outfit</li>
            <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-orange-500" /> +bonus per score point above 50</li>
            <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> +5 for wishlisting an Eco-A piece</li>
          </ul>
        </div>
      </div>

      <div>
        <div className="overline text-neutral-500 mb-3">Recent activity</div>
        {data.log.length === 0 ? (
          <div className="border rounded-lg p-12 text-center text-neutral-500 text-sm">No activity yet — log an outfit to start earning.</div>
        ) : (
          <div className="border rounded-lg divide-y" data-testid="coins-log">
            {data.log.map((l) => (
              <div key={l.id} className="p-4 flex items-center justify-between">
                <div>
                  <div className="text-sm">{l.reason}</div>
                  <div className="text-xs text-neutral-500 font-mono mt-0.5">{l.created_at?.slice(0, 10)}</div>
                </div>
                <div className={`font-mono text-lg ${l.amount > 0 ? "text-emerald-600" : "text-red-600"}`}>
                  {l.amount > 0 ? `+${l.amount}` : l.amount}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
