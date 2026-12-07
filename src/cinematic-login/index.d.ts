export interface CinematicCredentials {
  username: string;
  password: string;
  remember: boolean;
  poste?: 'Poste Jour' | 'Poste Nuit';
}

export interface CinematicLoginResult {
  ok?: boolean;
  message?: string;
  [key: string]: unknown;
}

export interface CinematicLoginOptions {
  fontUrl?: string;
  intro?: "always" | "session" | "never";
  gate?: boolean;
  sound?: boolean;
  volume?: number;
  quality?: "auto" | "high" | "low";
  existingForm?: HTMLFormElement | null;
  forgotHref?: string | null;
  fieldNames?: { username?: string; password?: string; remember?: string };
  onSubmit?: (
    credentials: CinematicCredentials,
    login: CinematicLogin,
  ) => unknown | Promise<unknown>;
  onSuccess?: (result: unknown, login: CinematicLogin) => void;
  onReady?: (login: CinematicLogin) => void;
  onIntroComplete?: (login: CinematicLogin) => void;
  labels?: Record<string, string>;
  storageKey?: string;
}

export interface CinematicLogin {
  ready: Promise<CinematicLogin>;
  skip: () => void;
  replay: () => void;
  success: () => Promise<void>;
  reset: () => Promise<void>;
  destroy: () => void;
  enableSound: () => Promise<void>;
  disableSound: () => void;
  setStatus: (type: string, message: string) => void;
  readonly phase: string;
  readonly timeline: unknown;
  readonly elements: Record<string, HTMLElement>;
}

export function createCinematicLogin(
  container: HTMLElement,
  options?: CinematicLoginOptions,
): CinematicLogin;

export default createCinematicLogin;
