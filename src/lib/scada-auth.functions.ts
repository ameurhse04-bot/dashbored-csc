import { createServerFn } from "@tanstack/react-start";
import { redirect } from "@tanstack/react-router";
import {
  setResponseHeader,
  useSession,
} from "@tanstack/react-start/server";
import { z } from "zod";

interface ScadaSession {
  unlocked?: boolean;
  username?: string;
  poste?: "Poste Jour" | "Poste Nuit";
}

const SESSION_SECONDS = 60 * 60 * 12;
const REMEMBERED_SESSION_SECONDS = 60 * 60 * 24 * 30;

function sessionOptions(secret: string, maxAge: number) {
  return {
    password: secret,
    name: "csc-scada-session",
    maxAge,
    cookie: {
      httpOnly: true,
      secure: true,
      sameSite: "none" as const,
      partitioned: true,
      path: "/",
    },
  };
}

export const authenticateScada = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      username: z.string().min(1).max(128),
      password: z.string().min(1).max(256),
      remember: z.boolean(),
      poste: z.enum(["Poste Jour", "Poste Nuit"]),
    }),
  )
  .handler(async ({ data }) => {
    const expectedUsername = process.env["SCADA_USERNAME"];
    const expectedPassword = process.env["SCADA_PASSWORD"];
    const sessionSecret = process.env["SESSION_SECRET"];

    if (!expectedUsername || !expectedPassword || !sessionSecret) {
      console.error("SCADA authentication is not configured");
      return {
        ok: false as const,
        message: "La connexion est temporairement indisponible.",
      };
    }

    const { credentialsMatch } = await import("./scada-credentials");
    const valid = credentialsMatch(data, {
      username: expectedUsername,
      password: expectedPassword,
    });

    if (!valid) {
      return {
        ok: false as const,
        message: "Identifiant ou mot de passe incorrect.",
      };
    }

    const session = await useSession<ScadaSession>(
      sessionOptions(
        sessionSecret,
        data.remember ? REMEMBERED_SESSION_SECONDS : SESSION_SECONDS,
      ),
    );
    await session.update({
      unlocked: true,
      username: expectedUsername,
      poste: data.poste,
    });
    setResponseHeader("cache-control", "no-store");

    return { ok: true as const };
  });

export const getScadaDocument = createServerFn({ method: "GET" }).handler(
  async () => {
    const sessionSecret = process.env["SESSION_SECRET"];
    if (!sessionSecret) throw redirect({ to: "/" });

    const session = await useSession<ScadaSession>(
      sessionOptions(sessionSecret, REMEMBERED_SESSION_SECONDS),
    );
    if (!session.data.unlocked || !session.data.username) {
      throw redirect({ to: "/" });
    }

    setResponseHeader("cache-control", "private, no-store");
    const { scadaDocument, withPoste } = await import("./scada-document.server");
    return { html: withPoste(scadaDocument, session.data.poste) };
  },
);

export const logoutScada = createServerFn({ method: "POST" }).handler(
  async () => {
    const sessionSecret = process.env["SESSION_SECRET"];
    if (!sessionSecret) return { ok: true as const };

    const session = await useSession<ScadaSession>(
      sessionOptions(sessionSecret, REMEMBERED_SESSION_SECONDS),
    );
    await session.clear();
    setResponseHeader("cache-control", "no-store");
    return { ok: true as const };
  },
);
