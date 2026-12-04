import { createHash, timingSafeEqual } from "node:crypto";

export interface CredentialPair {
  username: string;
  password: string;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/** Compare both fields before returning so neither match leaks through timing. */
export function credentialsMatch(
  input: CredentialPair,
  expected: CredentialPair,
): boolean {
  const usernameMatches = timingSafeEqual(
    digest(input.username.trim().toLowerCase()),
    digest(expected.username.trim().toLowerCase()),
  );
  const passwordMatches = timingSafeEqual(
    digest(input.password),
    digest(expected.password),
  );

  return usernameMatches && passwordMatches;
}
