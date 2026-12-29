import { cleanText } from "./store.js";

const DEFAULT_MAX_NUMBER = 99;

export function getMaxNumber() {
  const parsed = Number.parseInt(process.env.VOTE_MAX_NUMBER || "", 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_NUMBER;
}

/** A whole number, or null. "7abc" and "7.5" are not contestant numbers. */
export function parseContestantNumber(value) {
  const text = String(value ?? "").trim();
  return /^\d+$/.test(text) ? Number(text) : null;
}

/** Early votes named a nominee instead of a number, so both still count. */
function voteTarget(vote) {
  const number = parseContestantNumber(vote.number) ?? parseContestantNumber(vote.nominee);
  if (number != null) {
    return { key: "n:" + number, label: { number } };
  }
  const nominee = cleanText(vote.nominee, 80);
  return nominee ? { key: "l:" + nominee, label: { nominee } } : null;
}

function compareLabels(a, b) {
  if (a.number != null && b.number != null) {
    return a.number - b.number;
  }
  return String(a.nominee || a.number).localeCompare(String(b.nominee || b.number));
}

/** Results from most to fewest votes. A tie for first has several winners. */
export function tallyVotes(votes) {
  const tally = new Map();
  for (const vote of votes) {
    const target = voteTarget(vote);
    if (!target) continue;
    const row = tally.get(target.key) || { ...target.label, count: 0 };
    row.count += 1;
    tally.set(target.key, row);
  }
  const results = [...tally.values()].sort((a, b) => b.count - a.count || compareLabels(a, b));
  return { results, winners: results.filter((row) => row.count === results[0].count) };
}

function voterKey(name) {
  return cleanText(name, 80).toLowerCase();
}

export function hasVoted(votes, { voter, deviceId }) {
  return votes.some(
    (vote) =>
      (deviceId && vote.deviceId === deviceId) || voterKey(vote.voter) === voterKey(voter)
  );
}
