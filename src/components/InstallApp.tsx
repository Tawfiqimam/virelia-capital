"use client";
import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export default function InstallApp() {
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [show, setShow] = useState(false);
  const [iosSteps, setIosSteps] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return;
    const dismissedAt = Number(localStorage.getItem("virelia-install-dismissed") || 0);
    if (Date.now() - dismissedAt < 14 * 864e5) return;
    const isMobile = window.matchMedia("(max-width: 820px)").matches || "ontouchstart" in window;
    if (!isMobile) return;
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as InstallEvent); setShow(true); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const timer = isIos ? setTimeout(() => setShow(true), 2500) : undefined;
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); if (timer) clearTimeout(timer); };
  }, []);

  function dismiss() {
    localStorage.setItem("virelia-install-dismissed", String(Date.now()));
    setShow(false); setIosSteps(false);
  }
  async function install() {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice.catch(() => ({ outcome: "dismissed" }));
      if (choice.outcome === "accepted") setShow(false); else dismiss();
      setDeferred(null);
    } else {
      setIosSteps(true);
    }
  }
  if (!show) return null;
  return (
    <div className="installbanner" role="dialog" aria-label="Install the Virelia app">
      <img src="/images/icon-192.png" alt="" width={44} height={44} />
      <div className="installtext">
        <b>Install Virelia app</b>
        {iosSteps ? (
          <span>Tap <Share size={13} aria-hidden /> Share, then Add to Home Screen. The Virelia logo will appear on your phone.</span>
        ) : (
          <span>Add Virelia to your home screen for fast premium access.</span>
        )}
      </div>
      {!iosSteps ? (
        <button className="btn small gold" onClick={install}><Download size={15} aria-hidden /> Install app</button>
      ) : null}
      <button className="installclose" onClick={dismiss} aria-label="Dismiss install prompt"><X size={16} /></button>
    </div>
  );
}
