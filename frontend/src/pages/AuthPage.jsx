import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function AuthPage({ mode }) {
  const isLogin = mode === "login";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { login, register } = useAuth();
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      toast.success(isLogin ? "Welcome back" : "Account created");
      nav("/feed");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-70px)] grid grid-cols-1 md:grid-cols-2">
      <div className="hidden md:block relative">
        <img
          src="https://images.unsplash.com/photo-1551232864-3f0890e580d9?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200"
          alt="Fashion editorial"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-black/40 to-transparent" />
        <div className="absolute bottom-8 left-8 right-8 text-white">
          <div className="overline text-white/70">FitAI</div>
          <h2 className="editorial-heading text-5xl mt-2 leading-tight">Confidence,<br/>tailored to <em className="italic">you</em>.</h2>
        </div>
      </div>
      <div className="flex items-center justify-center p-8 md:p-16">
        <form onSubmit={submit} className="w-full max-w-sm space-y-6" data-testid="auth-form">
          <div>
            <div className="overline text-neutral-500">{isLogin ? "Welcome back" : "Create your account"}</div>
            <h1 className="editorial-heading text-4xl mt-2">{isLogin ? "Sign in" : "Get started"}</h1>
          </div>

          {!isLogin && (
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" data-testid="auth-name" value={name} onChange={(e) => setName(e.target.value)} required className="h-11" />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" data-testid="auth-email" value={email} onChange={(e) => setEmail(e.target.value)} required className="h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" data-testid="auth-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="h-11" />
          </div>

          <Button type="submit" data-testid="auth-submit" disabled={loading} className="w-full h-11 rounded-full bg-black hover:bg-orange-600 transition-colors duration-200">
            {loading ? "..." : (isLogin ? "Sign in" : "Create account")}
          </Button>

          <p className="text-sm text-neutral-600 text-center">
            {isLogin ? "New to FitAI? " : "Already have an account? "}
            <Link to={isLogin ? "/register" : "/login"} data-testid="auth-switch" className="underline hover:text-orange-600">
              {isLogin ? "Create one" : "Sign in"}
            </Link>
          </p>

          <div className="mt-4 p-3 rounded-md bg-neutral-100 text-xs text-neutral-600 font-mono">
            <div>Demo: priya@fitai.com / priya1234</div>
            <div>Admin: admin@fitai.com / admin1234</div>
          </div>
        </form>
      </div>
    </div>
  );
}
