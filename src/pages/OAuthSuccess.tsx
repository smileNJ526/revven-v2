import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const OAuthSuccess = () => {
  const navigate = useNavigate();
  const [isMainWindow, setIsMainWindow] = useState(false);

  useEffect(() => {
    // Check if this is a full-page OAuth redirect (Threads)
    const oauthPlatform = localStorage.getItem('oauth_platform');
    const returnUrl = localStorage.getItem('oauth_return_url');
    
    if (oauthPlatform && returnUrl) {
      // This was a full-page redirect
      setIsMainWindow(true);
      
      // Clear OAuth state
      localStorage.removeItem('oauth_platform');
      localStorage.removeItem('oauth_profile_id');
      localStorage.removeItem('oauth_return_url');
      
      // Set flag for parent page to reload accounts
      sessionStorage.setItem('oauth_just_returned', 'true');
      
      // Redirect back after 2 seconds
      const timer = setTimeout(() => {
        navigate(returnUrl);
      }, 2000);
      
      return () => clearTimeout(timer);
    } else {
      // This is a popup window - close it after a brief delay
      const timer = setTimeout(() => {
        window.close();
      }, 2000);
      
      return () => clearTimeout(timer);
    }
  }, [navigate]);

  const handleClose = () => {
    window.close();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-6">
        <div className="flex justify-center">
          <Loader2 className="h-16 w-16 text-primary animate-spin" />
        </div>
        
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-foreground">
            Verifying Connection...
          </h1>
          <p className="text-muted-foreground">
            Completing authorization. This window will close automatically.
          </p>
          <p className="text-sm text-muted-foreground">
            Your account status will be verified in the main window.
          </p>
        </div>

        <Button 
          onClick={handleClose}
          variant="outline"
          className="w-full"
        >
          Close Window
        </Button>
      </Card>
    </div>
  );
};

export default OAuthSuccess;