import { timingSafeEqual } from "node:crypto";

function adminCode() {
  return String(process.env.GALLERY_ADMIN_CODE || "").trim();
}

/**
 * Hold uploads for review. Off unless GALLERY_MODERATION is "on", and never on
 * without an admin code, because then nobody could approve anything.
 */
export function isModerationEnabled() {
  return process.env.GALLERY_MODERATION === "on" && adminCode() !== "";
}

/** The code travels in a header, not the address, so it stays out of request logs. */
export function verifyAdminCode(request) {
  const expected = Buffer.from(adminCode());
  const given = Buffer.from(String(request.headers.get("x-admin-code") || "").trim());
  return expected.length > 0 && expected.length === given.length && timingSafeEqual(expected, given);
}

export function getVoteCloseTime() {
  const configured = String(process.env.VOTE_CLOSE_TIME || "").trim();
  return configured || "2026-05-30T21:00:00-07:00";
}

export function isVoteClosed(now = Date.now()) {
  return now >= new Date(getVoteCloseTime()).getTime();
}
