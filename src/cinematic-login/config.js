/**
 * SONATRACH CSC — Cinematic Login Layer
 * Default configuration, palette and labels.
 * Every value here can be overridden through createCinematicLogin(container, options).
 */

/** Brand + scene palette (hex, linear-safe for three.js Color). */
export const PALETTE = {
  night: 0x03060c,
  fog: 0x0a121c,
  horizon: 0x2b1b12,
  steel: 0xb9c2cb,
  steelDark: 0x28313b,
  white: 0xe8edf3,
  blue: 0x2f6db5,
  blueGlow: 0x5aa8ff,
  orange: 0xf47920,
  amber: 0xffa04a,
};

/** Default UI copy (French). Override any key through options.labels. */
export const DEFAULT_LABELS = {
  gateKicker: 'Expérience immersive',
  gateHint: 'Son recommandé',
  gateEnter: 'Entrer',
  gateMuted: 'Entrer sans son',
  gateSkip: 'Accéder directement à la connexion',
  loading: 'Initialisation de la scène…',
  skip: "Passer l'intro",
  replay: "Revoir l'intro",
  soundOn: 'Couper le son',
  soundOff: 'Activer le son',
  slogan: 'نسهر لتكون الأفضل',
  identity: 'CSC',
  division: 'DIVISION HSE — RHOURDE EL NOUSS',
  cardEyebrow: 'Accès sécurisé',
  cardTitle: 'Connexion',
  cardSubtitle: 'Plateforme Hygiène, Sécurité & Environnement',
  username: 'Identifiant',
  password: 'Mot de passe',
  remember: 'Se souvenir de moi',
  forgot: 'Mot de passe oublié ?',
  submit: 'Se connecter',
  submitting: 'Vérification…',
  success: 'Accès autorisé',
  error: 'Identifiant ou mot de passe incorrect',
  missing: 'Veuillez renseigner vos identifiants',
  showPassword: 'Afficher le mot de passe',
  hidePassword: 'Masquer le mot de passe',
  secure: 'Connexion chiffrée',
  footer: '© SONATRACH · Division HSE · Rhourde El Nouss',
  srTitle: 'SONATRACH — CSC, Division HSE Rhourde El Nouss — Connexion',
};

export const DEFAULTS = {
  /** URL of the typeface JSON used for the 3D wordmark. */
  fontUrl: './fonts/barlow-extrabold.typeface.json',
  /** 'always' | 'session' (once per browser session) | 'never' */
  intro: 'always',
  /** Show the "Entrer" gate first (needed so browsers allow sound). */
  gate: true,
  /** Start with sound enabled when the user enters through the gate. */
  sound: true,
  /** Master volume 0..1 */
  volume: 0.8,
  /** 'auto' | 'high' | 'low' */
  quality: 'auto',
  /**
   * Existing <form> element from the host application. When provided it is
   * moved (not copied) into the glass card, so all its handlers keep working.
   */
  existingForm: null,
  /** Link for "forgot password". Set to null to hide it. */
  forgotHref: '#',
  /** Field names used by the built-in form (match your backend if posting natively). */
  fieldNames: { username: 'username', password: 'password', remember: 'remember' },
  /**
   * Called with { username, password, remember } when the built-in form is
   * submitted. Return/resolve { ok: true } (or anything truthy) to play the
   * exit transition, { ok: false, message } to show an error. Wire this to
   * your EXISTING authentication function — the layer never authenticates.
   */
  onSubmit: null,
  /** Called after the success exit transition finishes (e.g. redirect). */
  onSuccess: null,
  onReady: null,
  onIntroComplete: null,
  labels: {},
  storageKey: 'sonatrach-csc-intro-seen',
};

/** Intro timing (seconds). Kept in one place so the pacing can be tuned. */
export const TIMING = {
  syllableStart: 5.0,
  syllableGap: 1.0,
  assemble: 9.3,
  impact: 10.35,
  brand: 11.0,
  login: 14.2,
};
