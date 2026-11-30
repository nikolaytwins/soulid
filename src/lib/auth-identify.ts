/**
 * Soft-login (ticket without password) is only for brand-new emails claiming
 * a guest star owned by this browser. Existing accounts always need a password.
 */
export type IdentifyDecision = "create_and_ticket" | "needs_password" | "forbidden";

export function decideIdentify(input: {
  userExists: boolean;
  /** This browser's ss_guest cookie matches the unbound profile.guestKey */
  guestOwnsProfile: boolean;
}): IdentifyDecision {
  if (input.userExists) return "needs_password";
  if (!input.guestOwnsProfile) return "forbidden";
  return "create_and_ticket";
}
