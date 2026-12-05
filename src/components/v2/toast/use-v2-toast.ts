import * as React from "react";

import type { ToastActionElement, ToastProps } from "@/components/ui/toast";

/**
 * V2 toast store — deliberately separate from the v1 `use-toast` store so
 * v2 toasts render ONLY in the V2Toaster (mounted inside the /v2 shell)
 * and never in the v1 toasters mounted globally in App.tsx (and vice versa).
 */

const TOAST_LIMIT = 3;
const DEFAULT_DURATION = 5000;
const XP_DURATION = 3500;
const REMOVE_DELAY = 300; // matches exit animation

export type V2ToastVariant = "default" | "success" | "destructive" | "xp";

export interface V2XpPayload {
  amount: number;
  multiplier?: number;
  source?: string;
}

export type V2ToasterToast = ToastProps & {
  id: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: ToastActionElement;
  variant?: V2ToastVariant;
  xp?: V2XpPayload;
};

let count = 0;
function genId() {
  count = (count + 1) % Number.MAX_SAFE_INTEGER;
  return count.toString();
}

type State = { toasts: V2ToasterToast[] };

const listeners: Array<(state: State) => void> = [];
let memoryState: State = { toasts: [] };

function emit() {
  listeners.forEach((l) => l(memoryState));
}

const dismissTimers = new Map<string, ReturnType<typeof setTimeout>>();
const removeTimers = new Map<string, ReturnType<typeof setTimeout>>();

function scheduleRemove(id: string) {
  if (removeTimers.has(id)) return;
  removeTimers.set(
    id,
    setTimeout(() => {
      removeTimers.delete(id);
      memoryState = { toasts: memoryState.toasts.filter((t) => t.id !== id) };
      emit();
    }, REMOVE_DELAY),
  );
}

function dismissToast(id?: string) {
  const ids = id ? [id] : memoryState.toasts.map((t) => t.id);
  ids.forEach((tid) => {
    const timer = dismissTimers.get(tid);
    if (timer) {
      clearTimeout(timer);
      dismissTimers.delete(tid);
    }
    scheduleRemove(tid);
  });
  memoryState = {
    toasts: memoryState.toasts.map((t) =>
      id === undefined || t.id === id ? { ...t, open: false } : t,
    ),
  };
  emit();
}

type ToastInput = Omit<V2ToasterToast, "id" | "open" | "onOpenChange">;

function addToast(input: ToastInput) {
  const id = genId();
  const duration =
    input.duration ?? (input.variant === "xp" ? XP_DURATION : DEFAULT_DURATION);

  const toast: V2ToasterToast = {
    ...input,
    id,
    open: true,
    onOpenChange: (open) => {
      if (!open) dismissToast(id);
    },
  };

  const next = [toast, ...memoryState.toasts];
  const evicted = next.slice(TOAST_LIMIT);
  evicted.forEach((t) => {
    const dt = dismissTimers.get(t.id);
    if (dt) {
      clearTimeout(dt);
      dismissTimers.delete(t.id);
    }
    const rt = removeTimers.get(t.id);
    if (rt) {
      clearTimeout(rt);
      removeTimers.delete(t.id);
    }
  });
  memoryState = { toasts: next.slice(0, TOAST_LIMIT) };
  emit();

  if (duration !== Infinity) {
    dismissTimers.set(
      id,
      setTimeout(() => dismissToast(id), duration),
    );
  }

  return {
    id,
    dismiss: () => dismissToast(id),
    update: (patch: Partial<ToastInput>) => {
      memoryState = {
        toasts: memoryState.toasts.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      };
      emit();
    },
  };
}

/** Fire a v2 toast. */
export function v2Toast(input: ToastInput) {
  return addToast(input);
}

v2Toast.success = (input: Omit<ToastInput, "variant">) =>
  addToast({ ...input, variant: "success" });

v2Toast.error = (input: Omit<ToastInput, "variant">) =>
  addToast({ ...input, variant: "destructive" });

/** XP gain toast (gamification). */
v2Toast.xp = (xp: V2XpPayload, extra?: Omit<ToastInput, "variant" | "xp">) =>
  addToast({ ...extra, variant: "xp", xp });

v2Toast.dismiss = (id?: string) => dismissToast(id);

export function useV2Toast() {
  const [state, setState] = React.useState<State>(memoryState);

  React.useEffect(() => {
    listeners.push(setState);
    return () => {
      const index = listeners.indexOf(setState);
      if (index > -1) listeners.splice(index, 1);
    };
  }, []);

  return {
    ...state,
    toast: v2Toast,
    dismiss: v2Toast.dismiss,
  };
}
