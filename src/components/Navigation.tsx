import { Link, useLocation } from "react-router";
import { Sparkles, Heart, Gift, User, LogOut, Shield, Calendar, Wand2, Wrench, Sparkle, Image as ImageIcon, Users, Lightbulb, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import revvenLogo from "@/assets/revven-logo-original.webp";
import NotificationBell from "@/components/NotificationBell";

export function Navigation() {
  const location = useLocation();
  const { user, signOut } = useAuth();

  const { data: profile } = useUserProfile();

  const isActive = (path: string) => {
    if (path === "/community") {
      return location.pathname.startsWith("/community");
    }
    return location.pathname === path;
  };

  const baseNavLinks = [
    { path: "/dashboard", label: "Prompter", icon: Sparkles },
    { path: "/library", label: "Library", icon: Heart },
    { path: "/community", label: "Community", icon: Heart },
  ];

  const beastNavLinks = [
    { path: "/chat", label: "Chat", icon: MessageSquare },
    { path: "/creator", label: "Creator", icon: Wand2 },
    { path: "/tools", label: "Tools", icon: Wrench },
  ];

  // Reorder nav links for Beast/Elite: Chat, Prompter, Creator, Tools, Library, Community
  const navLinks = profile?.is_beast || profile?.is_elite 
    ? [
        beastNavLinks[0], // Chat
        baseNavLinks[0], // Prompter
        beastNavLinks[1], // Creator
        beastNavLinks[2], // Tools
        ...baseNavLinks.slice(1), // Library, Community
      ]
    : baseNavLinks;

  const defaultEventLink = "https://go.aiforbusiness.com/revven-summit-register";
  const eventLink = profile?.referrer_affiliate_link || defaultEventLink;

  return (
    <nav className="border-b border-white/20 backdrop-blur-xl bg-background/80 sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 overflow-hidden rounded-sm max-h-14" style={{ backgroundColor: 'hsl(var(--background))' }}>
            <img 
              src={revvenLogo} 
              alt="Revven Logo" 
              className="h-[9.7125rem] w-auto -mt-2 electric-glow"
              style={{ mixBlendMode: 'lighten' }}
            />
          </Link>

          <div className="flex items-center gap-6">
            {navLinks.map(({ path, label, icon: Icon }) => (
              <Link
                key={path}
                to={path}
                className={`flex items-center gap-2 text-sm font-medium transition-colors ${
                  isActive(path)
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </Link>
            ))}
            
            <a
              href={eventLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-1.5 text-sm font-semibold bg-primary/10 text-primary rounded-full border border-primary/30 hover:bg-primary/20 transition-all animate-pulse shadow-[0_0_10px_hsl(var(--primary)/0.4)]"
            >
              <Calendar className="h-4 w-4" />
              Free AI Event
            </a>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-10 w-10 rounded-full p-0">
                  <Avatar className="h-10 w-10 border-2 border-primary/50">
                    {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="Profile" />}
                    <AvatarFallback className="bg-primary/20 text-primary font-semibold">
                      {profile?.display_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="glass-card w-56 border-primary/30">
                <div className="px-2 py-2">
                  <p className="text-sm font-medium">{profile?.display_name || "User"}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                </div>
                <DropdownMenuSeparator className="bg-white/20" />
                <DropdownMenuItem asChild>
                  <Link to="/profile" className="cursor-pointer">
                    <User className="mr-2 h-4 w-4" />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/invites" className="cursor-pointer">
                    <Gift className="mr-2 h-4 w-4" />
                    Invites
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/suggestions" className="cursor-pointer">
                    <Lightbulb className="mr-2 h-4 w-4" />
                    Suggestion Box
                  </Link>
                </DropdownMenuItem>
                {(profile?.is_beast || profile?.is_elite || profile?.is_admin) && (
                  <DropdownMenuItem asChild>
                    <Link to="/workspaces" className="cursor-pointer">
                      <Users className="mr-2 h-4 w-4" />
                      Workspaces
                    </Link>
                  </DropdownMenuItem>
                )}
                {profile?.is_admin && (
                  <DropdownMenuItem asChild>
                    <Link to="/admin" className="cursor-pointer">
                      <Shield className="mr-2 h-4 w-4" />
                      Admin Panel
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator className="bg-white/20" />
                <DropdownMenuItem onClick={() => void signOut()} className="cursor-pointer text-destructive">
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </nav>
  );
}
