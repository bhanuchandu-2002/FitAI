import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import "@/App.css";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import ChatAssistant from "@/components/ChatAssistant";
import Landing from "@/pages/Landing";
import AuthPage from "@/pages/AuthPage";
import Shop from "@/pages/Shop";
import Feed from "@/pages/Feed";
import ProductDetail from "@/pages/ProductDetail";
import Wishlist from "@/pages/Wishlist";
import Closet from "@/pages/Closet";
import Profile from "@/pages/Profile";
import Admin from "@/pages/Admin";
import Looks from "@/pages/Looks";
import Plan from "@/pages/Plan";
import PublicLook from "@/pages/PublicLook";
import AvatarBuilder from "@/pages/AvatarBuilder";
import Bag from "@/pages/Bag";
import Streak from "@/pages/Streak";
import { Groups, GroupDetail } from "@/pages/Groups";
import CoinsPage from "@/pages/CoinsPage";
import { Toaster } from "@/components/ui/sonner";

const Protected = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

const AdminOnly = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <Navigate to="/" replace />;
  return children;
};

function Shell() {
  const [chatOpen, setChatOpen] = useState(false);
  const location = useLocation();
  const hideNav = location.pathname.startsWith("/admin");

  return (
    <>
      {!hideNav && <Navbar onOpenChat={() => setChatOpen(true)} />}
      <main className="min-h-[calc(100vh-70px)]">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/feed" element={<Feed />} />
          <Route path="/wishlist" element={<Protected><Wishlist /></Protected>} />
          <Route path="/closet" element={<Protected><Closet /></Protected>} />
          <Route path="/looks" element={<Protected><Looks /></Protected>} />
          <Route path="/plan" element={<Protected><Plan /></Protected>} />
          <Route path="/avatar" element={<Protected><AvatarBuilder /></Protected>} />
          <Route path="/bag" element={<Protected><Bag /></Protected>} />
          <Route path="/streak" element={<Protected><Streak /></Protected>} />
          <Route path="/groups" element={<Protected><Groups /></Protected>} />
          <Route path="/groups/:id" element={<Protected><GroupDetail /></Protected>} />
          <Route path="/coins" element={<Protected><CoinsPage /></Protected>} />
          <Route path="/l/:shareId" element={<PublicLook />} />
          <Route path="/profile" element={<Protected><Profile /></Protected>} />
          <Route path="/admin" element={<AdminOnly><Admin /></AdminOnly>} />
        </Routes>
      </main>
      <ChatAssistant open={chatOpen} onOpenChange={setChatOpen} />
      <Toaster position="top-right" />
    </>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
