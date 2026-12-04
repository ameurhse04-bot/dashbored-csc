import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import type { CinematicLogin } from "../cinematic-login";
import { authenticateScada } from "@/lib/scada-auth.functions";
import "../cinematic-login/styles.css";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SONATRACH CSC — Connexion SCADA" },
      {
        name: "description",
        content:
          "Accès sécurisé à la plateforme SCADA de passation de consigne et de suivi HSE de SONATRACH CSC, Division HSE Rhourde El Nouss.",
      },
      { property: "og:title", content: "SONATRACH CSC — Connexion SCADA" },
      {
        property: "og:description",
        content:
          "Connexion cinématique à la plateforme SCADA de la Division HSE Rhourde El Nouss.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CinematicLoginPage,
});

function CinematicLoginPage() {
  const hostRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const authenticate = useServerFn(authenticateScada);
  const routerRef = useRef(router);
  const authenticateRef = useRef(authenticate);
  const [bootState, setBootState] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  routerRef.current = router;
  authenticateRef.current = authenticate;

  useEffect(() => {
    let cancelled = false;
    let login: CinematicLogin | undefined;

    async function mount() {
      if (!hostRef.current) return;
      try {
        const { createCinematicLogin } = await import("../cinematic-login/index.js");
        if (cancelled || !hostRef.current) return;
        login = createCinematicLogin(hostRef.current, {
          fontUrl: "/cinematic-login/fonts/barlow-extrabold.typeface.json",
          forgotHref: null,
          gate: false,
          intro: "always",
          onSubmit: async (credentials) =>
            authenticateRef.current({ data: credentials }),
          onSuccess: () => {
            void routerRef.current.navigate({ to: "/scada" });
          },
          labels: {
            cardSubtitle: "Plateforme SCADA · Hygiène, Sécurité & Environnement",
          },
        });
        setBootState("ready");
      } catch (error) {
        console.error("Unable to start the cinematic login", error);
        if (!cancelled) setBootState("error");
      }
    }

    void mount();
    return () => {
      cancelled = true;
      login?.destroy();
    };
  }, []);

  return (
    <main className="cinematic-login-page" aria-label="Connexion SONATRACH CSC">
      <div ref={hostRef} className="cinematic-login-host" />
      {bootState === "loading" && (
        <div className="cinematic-boot" role="status" aria-live="polite">
          <span className="cinematic-boot__mark">CSC</span>
          <span className="cinematic-boot__line" aria-hidden="true" />
          <p className="cinematic-boot__label">Initialisation de l’expérience</p>
        </div>
      )}
      {bootState === "error" && (
        <div className="cinematic-fallback" role="alert">
          <span className="cinematic-boot__mark">CSC</span>
          <h1>L’expérience 3D n’a pas pu démarrer</h1>
          <p>Vérifiez que votre navigateur prend en charge WebGL.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Réessayer
          </button>
        </div>
      )}
    </main>
  );
}
