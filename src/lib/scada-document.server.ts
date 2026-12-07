import scadaDocument from "./scada-source.html?raw";

export { scadaDocument };

/** Applies the shift chosen at login so journal entries are filed under it. */
export function withPoste(html: string, poste: string | undefined): string {
  if (poste !== "Poste Jour" && poste !== "Poste Nuit") return html;
  return html.replace("let selectedPoste=posteCourant;", `let selectedPoste=${JSON.stringify(poste)};`);
}
