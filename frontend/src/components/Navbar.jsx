import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Heart, ShoppingBag, User, LogOut, Sparkles, LayoutDashboard, Shirt } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Navbar({ onOpenChat }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  return (
    <header className="sticky top-0 z-50 glass border-b border-black/5">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <Link to="/" data-testid="nav-logo" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <span className="editorial-heading text-2xl">FitAI</span>
        </Link>

        <nav className="hidden md:flex items-center gap-8 text-sm">
          <Link to="/shop" data-testid="nav-shop" className="hover:text-orange-600 transition-colors duration-200">Shop</Link>
          <Link to="/feed" data-testid="nav-feed" className="hover:text-orange-600 transition-colors duration-200">For You</Link>
          {user && <Link to="/plan" data-testid="nav-plan" className="hover:text-orange-600 transition-colors duration-200">Plan</Link>}
          {user && <Link to="/closet" data-testid="nav-closet" className="hover:text-orange-600 transition-colors duration-200">Closet</Link>}
          {user && <Link to="/looks" data-testid="nav-looks" className="hover:text-orange-600 transition-colors duration-200">Looks</Link>}
          {user && <Link to="/wishlist" data-testid="nav-wishlist" className="hover:text-orange-600 transition-colors duration-200">Wishlist</Link>}
        </nav>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenChat}
            data-testid="nav-chat-btn"
            className="rounded-full border-black/20 hover:bg-black hover:text-white transition-colors duration-200"
          >
            <Sparkles className="w-4 h-4 mr-2" /> Ask Stylist
          </Button>

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" data-testid="nav-user-menu" className="rounded-full">
                  <User className="w-5 h-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col">
                    <span className="font-medium">{user.name}</span>
                    <span className="text-xs text-muted-foreground">{user.email}</span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => nav("/profile")} data-testid="menu-profile">
                  <User className="w-4 h-4 mr-2" /> Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => nav("/wishlist")} data-testid="menu-wishlist">
                  <Heart className="w-4 h-4 mr-2" /> Wishlist
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => nav("/closet")} data-testid="menu-closet">
                  <Shirt className="w-4 h-4 mr-2" /> AI Closet
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => nav("/looks")} data-testid="menu-looks">
                  <Sparkles className="w-4 h-4 mr-2" /> Look Book
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => nav("/plan")} data-testid="menu-plan">
                  <Sparkles className="w-4 h-4 mr-2" /> Occasion Planner
                </DropdownMenuItem>
                {user.role === "admin" && (
                  <DropdownMenuItem onClick={() => nav("/admin")} data-testid="menu-admin">
                    <LayoutDashboard className="w-4 h-4 mr-2" /> Admin
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => { logout(); nav("/"); }} data-testid="menu-logout">
                  <LogOut className="w-4 h-4 mr-2" /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => nav("/login")} data-testid="nav-login">Log in</Button>
              <Button size="sm" onClick={() => nav("/register")} data-testid="nav-register" className="rounded-full bg-black text-white hover:bg-orange-600 transition-colors duration-200">
                Get Started
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
