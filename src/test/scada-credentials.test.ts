import { describe, expect, it } from "vitest";

import { credentialsMatch } from "@/lib/scada-credentials";

const currentAccount = { username: "medjeralli", password: "csc2026" };

describe("SCADA credentials", () => {
  it("accepts the current medjeralli username with the csc2026 password", () => {
    expect(
      credentialsMatch(
        { username: " MEDJERALLI ", password: "csc2026" },
        currentAccount,
      ),
    ).toBe(true);
  });

  it("rejects a password other than csc2026", () => {
    expect(
      credentialsMatch(
        { username: "medjeralli", password: "incorrect" },
        currentAccount,
      ),
    ).toBe(false);
  });

  it("rejects a username other than medjeralli", () => {
    expect(
      credentialsMatch(
        { username: "autre.utilisateur", password: "csc2026" },
        currentAccount,
      ),
    ).toBe(false);
  });
});
