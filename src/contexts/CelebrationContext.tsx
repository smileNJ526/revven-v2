import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import { useLocation } from "react-router";
import { XPGainToast } from "@/components/community/XPGainToast";
import { LevelUpCelebration } from "@/components/community/LevelUpCelebration";
import { BadgeUnlockAnimation } from "@/components/community/BadgeUnlockAnimation";
import { StreakCelebration } from "@/components/community/StreakCelebration";
import {
  V2LevelUpCelebration,
  V2StreakCelebration,
} from "@/components/v2/gamification/V2Gamification";
import { V2BadgeUnlockAnimation } from "@/components/v2/badges/V2BadgeUnlockAnimation";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { useCelebrationListener } from "@/hooks/useCelebrationListener";

interface XPGainData {
  id: string;
  amount: number;
  multiplier?: number;
  source?: string;
}

interface LevelUpData {
  oldLevel: number;
  newLevel: number;
  rankName: string;
}

interface BadgeUnlockData {
  badgeName: string;
  badgeIcon: string;
  rarity?: string;
}

interface StreakData {
  streakDays: number;
  multiplier: number;
}

interface CelebrationContextType {
  showXPGain: (amount: number, multiplier?: number, source?: string) => void;
  showLevelUp: (oldLevel: number, newLevel: number, rankName: string) => void;
  showBadgeUnlock: (badgeName: string, badgeIcon: string, rarity?: string) => void;
  showStreakCelebration: (streakDays: number, multiplier: number) => void;
}

const CelebrationContext = createContext<CelebrationContextType | undefined>(undefined);

/**
 * Mounts the realtime listener (xp_transactions + activity_feed) so
 * celebrations fire automatically. Must live inside the provider.
 */
function CelebrationListener() {
  useCelebrationListener();
  return null;
}

export function CelebrationProvider({ children }: { children: ReactNode }) {
  const [xpGains, setXPGains] = useState<XPGainData[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUpData | null>(null);
  const [badgeUnlock, setBadgeUnlock] = useState<BadgeUnlockData | null>(null);
  const [streak, setStreak] = useState<StreakData | null>(null);
  const location = useLocation();
  // In v2, celebrations render with the v2 components/tokens; v1 untouched.
  const isV2 = location.pathname.startsWith("/v2");
  // Ref keeps showXPGain referentially stable so the realtime listener does
  // not tear down / re-subscribe its channels on every route change.
  const isV2Ref = useRef(isV2);
  useEffect(() => {
    isV2Ref.current = isV2;
  }, [isV2]);
  // Mirror the v2 shell's dark mode (class lives on the .v2-theme shell div)
  // so full-screen celebration overlays match the active theme.
  const v2Dark =
    isV2 &&
    typeof document !== "undefined" &&
    !!document.querySelector(".v2-theme.dark");

  const showXPGain = useCallback(
    (amount: number, multiplier?: number, source?: string) => {
      if (isV2Ref.current) {
        // Route XP gains through the v2 toast system (renders in V2Toaster).
        v2Toast.xp({ amount, multiplier, source });
        return;
      }
      const id = `${Date.now()}-${Math.random()}`;
      setXPGains((prev) => [...prev, { id, amount, multiplier, source }]);
    },
    [],
  );

  const removeXPGain = useCallback((id: string) => {
    setXPGains((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const showLevelUp = useCallback((oldLevel: number, newLevel: number, rankName: string) => {
    setLevelUp({ oldLevel, newLevel, rankName });
  }, []);

  const showBadgeUnlock = useCallback((badgeName: string, badgeIcon: string, rarity?: string) => {
    setBadgeUnlock({ badgeName, badgeIcon, rarity });
  }, []);

  const showStreakCelebration = useCallback((streakDays: number, multiplier: number) => {
    setStreak({ streakDays, multiplier });
  }, []);

  return (
    <CelebrationContext.Provider
      value={{ showXPGain, showLevelUp, showBadgeUnlock, showStreakCelebration }}
    >
      <CelebrationListener />
      {children}

      {/* XP Gain Toasts (v1 only — v2 XP gains go through v2Toast.xp) */}
      {xpGains.map((gain) => (
        <XPGainToast
          key={gain.id}
          amount={gain.amount}
          multiplier={gain.multiplier}
          source={gain.source}
          onComplete={() => removeXPGain(gain.id)}
        />
      ))}

      {/* Level Up Celebration */}
      {levelUp &&
        (isV2 ? (
          <div className={v2Dark ? "v2-theme dark" : "v2-theme"}>
            <V2LevelUpCelebration
              oldLevel={levelUp.oldLevel}
              newLevel={levelUp.newLevel}
              rankName={levelUp.rankName}
              onComplete={() => setLevelUp(null)}
            />
          </div>
        ) : (
          <LevelUpCelebration
            oldLevel={levelUp.oldLevel}
            newLevel={levelUp.newLevel}
            rankName={levelUp.rankName}
            onComplete={() => setLevelUp(null)}
          />
        ))}

      {/* Badge Unlock Animation */}
      {badgeUnlock &&
        (isV2 ? (
          <div className={v2Dark ? "v2-theme dark" : "v2-theme"}>
            <V2BadgeUnlockAnimation
              badgeName={badgeUnlock.badgeName}
              badgeIcon={badgeUnlock.badgeIcon}
              rarity={badgeUnlock.rarity}
              onComplete={() => setBadgeUnlock(null)}
            />
          </div>
        ) : (
          <BadgeUnlockAnimation
            badgeName={badgeUnlock.badgeName}
            badgeIcon={badgeUnlock.badgeIcon}
            rarity={badgeUnlock.rarity}
            onComplete={() => setBadgeUnlock(null)}
          />
        ))}

      {/* Streak Celebration */}
      {streak &&
        (isV2 ? (
          <div className={v2Dark ? "v2-theme dark" : "v2-theme"}>
            <V2StreakCelebration
              streakDays={streak.streakDays}
              multiplier={streak.multiplier}
              onComplete={() => setStreak(null)}
            />
          </div>
        ) : (
          <StreakCelebration
            streakDays={streak.streakDays}
            multiplier={streak.multiplier}
            onComplete={() => setStreak(null)}
          />
        ))}
    </CelebrationContext.Provider>
  );
}

export function useCelebration() {
  const context = useContext(CelebrationContext);
  if (!context) {
    // Return no-op functions if not within provider (prevents crashes on public routes)
    return {
      showXPGain: () => {},
      showLevelUp: () => {},
      showBadgeUnlock: () => {},
      showStreakCelebration: () => {},
    };
  }
  return context;
}
