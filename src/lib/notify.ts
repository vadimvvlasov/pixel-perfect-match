// Browser notifications for a job that finished while the tab was in the background. Optional: without the API, a
// permission or in a test nothing happens.

const supported = () => typeof window !== "undefined" && "Notification" in window;

/** Asks once (on the first submit): later calls do nothing once the person has answered. */
export function askNotifications() {
  try {
    if (supported() && Notification.permission === "default") void Notification.requestPermission().catch(() => {});
  } catch {
    // an old browser with the callback API, or a blocked context
  }
}

/** Shows a notification when the tab is hidden; a click brings the tab back and calls `onClick`. */
export function notify(title: string, body: string, onClick: () => void) {
  try {
    if (!supported() || !document.hidden || Notification.permission !== "granted") return;
    const n = new Notification(title, { body, tag: `fieldsr-${body}` });
    n.onclick = () => {
      window.focus();
      onClick();
      n.close();
    };
  } catch {
    // a mobile browser allows them only from a service worker
  }
}
