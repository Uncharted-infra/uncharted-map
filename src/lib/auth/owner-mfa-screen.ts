export type VerificationPreview = "default" | "wrong" | "expired" | "locked";

export type VerificationError = {
  code: string;
  attemptsLeft?: number;
  retryAfterSeconds?: number;
};

export function getVerificationPreview(localMock: boolean, state?: string | string[]): VerificationPreview | undefined {
  if (!localMock) return undefined;
  return state === "wrong" || state === "expired" || state === "locked" ? state : "default";
}

export function previewVerificationError(preview?: VerificationPreview): VerificationError | null {
  switch (preview) {
    case "wrong": return { code: "CODE_INVALID", attemptsLeft: 4 };
    case "expired": return { code: "CODE_EXPIRED" };
    case "locked": return { code: "TOO_MANY_ATTEMPTS" };
    default: return null;
  }
}

export function verificationNotice(error: VerificationError) {
  switch (error.code) {
    case "CODE_INVALID":
      return {
        title: "That code is incorrect",
        message: error.attemptsLeft === undefined
          ? "Check your email and try again."
          : `Check your email and try again. ${error.attemptsLeft} ${error.attemptsLeft === 1 ? "attempt" : "attempts"} left.`,
        needsNewCode: false,
      };
    case "CODE_EXPIRED":
      return { title: "That code expired", message: "Request a new code to continue.", needsNewCode: true };
    case "TOO_MANY_ATTEMPTS":
      return { title: "Too many attempts", message: "This code is locked. Request a new code to try again.", needsNewCode: true };
    case "NO_ACTIVE_CODE":
      return { title: "No active code", message: "Request a new code to continue.", needsNewCode: true };
    case "RATE_LIMITED":
      return { title: "Wait before sending again", message: "You can use your latest code if it is still valid.", needsNewCode: false };
    case "DAILY_LIMIT":
      return { title: "Daily code limit reached", message: "Try again after the send limit resets.", needsNewCode: false };
    default:
      return { title: "Something went wrong", message: "Please try again.", needsNewCode: false };
  }
}
