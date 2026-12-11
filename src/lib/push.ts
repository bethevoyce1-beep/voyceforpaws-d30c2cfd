import { savePushSubscription } from "@/lib/acs.functions";

// Browser push ("notify me on this device"). Free, instant, and works with the
// app closed. On iPhone it only works once Voyce is added to the Home Screen.
export const VAPID_PUBLIC_KEY =
  "BLQua0ySPPoxNk5FBNN6MagJ8b81agSTC87Z5UjupkemPVbx-fOn4rFZR9_cft4otV-5K_A56IxuRa9sJN6Ma-w";

function urlB64ToUint8Array(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const base64 = (b64 + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const arr = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// Asks permission, registers the service worker, and saves this device's push
// subscription against the member's email so the alert workers can reach it.
export async function enableDevicePush(email: string): Promise<void> {
  if (!pushSupported()) {
    throw new Error(
      "This browser can't show notifications. On iPhone, add Voyce to your Home Screen first, then turn this on.",
    );
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notifications weren't allowed for this site.");
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlB64ToUint8Array(VAPID_PUBLIC_KEY),
    }));
  const j = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  const res = await savePushSubscription({
    data: {
      email,
      endpoint: j.endpoint ?? "",
      p256dh: j.keys?.p256dh ?? "",
      auth: j.keys?.auth ?? "",
      ua: navigator.userAgent,
    },
  });
  if (!res.ok) throw new Error(res.error || "Couldn't save this device for notifications.");
}
