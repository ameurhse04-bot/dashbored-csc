import {
  createFileRoute,
  useRouter,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";

import { getScadaDocument, logoutScada } from "@/lib/scada-auth.functions";

export const Route = createFileRoute("/scada")({
  loader: () => getScadaDocument(),
  head: () => ({
    meta: [
      { title: "SCADA — CSC RN HSE" },
      {
        name: "description",
        content:
          "Plateforme SCADA de passation de consigne, registre des événements, moyens d’intervention et indicateurs HSE du CSC Rhourde Nouss.",
      },
      { property: "og:title", content: "SCADA — CSC RN HSE" },
      {
        property: "og:description",
        content:
          "Suivi opérationnel et passation de consigne de la Division HSE Rhourde El Nouss.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ScadaPage,
});

function ScadaPage() {
  const { html } = Route.useLoaderData();
  const router = useRouter();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const logout = useServerFn(logoutScada);
  const logoutRef = useRef(logout);
  const leavingRef = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [leaving, setLeaving] = useState(false);
  logoutRef.current = logout;

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    const reveal = () => setLoaded(true);
    if (frame.contentDocument?.readyState === "complete") reveal();
    frame.addEventListener("load", reveal);
    const fallback = window.setTimeout(reveal, 1800);

    return () => {
      frame.removeEventListener("load", reveal);
      window.clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    async function handleMessage(event: MessageEvent) {
      if (
        event.origin !== window.location.origin ||
        event.source !== frameRef.current?.contentWindow ||
        event.data?.type !== "scada-logout" ||
        leavingRef.current
      ) {
        return;
      }

      leavingRef.current = true;
      setLeaving(true);
      await logoutRef.current();
      await router.navigate({ to: "/", replace: true });
      await router.invalidate();
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [router]);

  return (
    <main className="scada-page" aria-label="Plateforme SCADA CSC RN HSE">
      <iframe
        ref={frameRef}
        className="scada-frame"
        title="SCADA — Registre des événements et passation de consigne"
        srcDoc={html}
        sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-downloads"
        onLoad={() => setLoaded(true)}
      />
      {(!loaded || leaving) && (
        <div className="scada-loading" role="status" aria-live="polite">
          <span className="scada-loading__mark">CSC</span>
          <span className="scada-loading__line" aria-hidden="true" />
          <p>{leaving ? "Déconnexion…" : "Ouverture de la plateforme SCADA…"}</p>
        </div>
      )}
    </main>
  );
}
