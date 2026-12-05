// Monkey-patch sonner's toast to play notification sounds
import { toast } from "sonner";
import { playNotificationSound } from "@/lib/notification-sound";

const originalSuccess = toast.success.bind(toast);
const originalError = toast.error.bind(toast);
const originalInfo = toast.info.bind(toast);
const originalWarning = toast.warning.bind(toast);
const originalMessage = toast.message.bind(toast);

toast.success = (...args: Parameters<typeof toast.success>) => {
  playNotificationSound();
  return originalSuccess(...args);
};

toast.error = (...args: Parameters<typeof toast.error>) => {
  playNotificationSound();
  return originalError(...args);
};

toast.info = (...args: Parameters<typeof toast.info>) => {
  playNotificationSound();
  return originalInfo(...args);
};

toast.warning = (...args: Parameters<typeof toast.warning>) => {
  playNotificationSound();
  return originalWarning(...args);
};

toast.message = (...args: Parameters<typeof toast.message>) => {
  playNotificationSound();
  return originalMessage(...args);
};
