import { getVoteCloseTime, isVoteClosed } from "./_lib/admin.js";
import { cleanText, newId, readRecords, saveRecord } from "./_lib/store.js";
import { getMaxNumber, hasVoted, parseContestantNumber, tallyVotes } from "./_lib/votes.js";

async function loadVotes() {
  return (await readRecords("votes/")).map((record) => record.value);
}

export async function GET() {
  try {
    const votes = await loadVotes();
    const { results, winners } = tallyVotes(votes);
    const closed = isVoteClosed();
    return Response.json({
      results,
      totalVotes: votes.length,
      closed,
      closesAt: getVoteCloseTime(),
      winners: closed ? winners : [],
    });
  } catch (error) {
    console.error("Vote results failed:", error);
    return Response.json({ error: "Results are not available right now." }, { status: 503 });
  }
}

export async function POST(request) {
  if (isVoteClosed()) {
    return Response.json({ error: "Voting is closed." }, { status: 403 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Could not read that vote." }, { status: 400 });
  }

  const voter = cleanText(body?.voter, 80);
  const deviceId = cleanText(body?.deviceId, 64);
  const number = parseContestantNumber(body?.number);
  const maxNumber = getMaxNumber();

  if (!voter) {
    return Response.json({ error: "Please enter your name." }, { status: 400 });
  }
  if (number == null || number < 1 || number > maxNumber) {
    return Response.json(
      { error: "Enter a contestant number between 1 and " + maxNumber + "." },
      { status: 400 }
    );
  }

  try {
    if (hasVoted(await loadVotes(), { voter, deviceId })) {
      return Response.json(
        { error: "That name or phone already voted. One vote per guest." },
        { status: 409 }
      );
    }
    const id = newId();
    await saveRecord(`votes/${id}.json`, {
      id,
      voter,
      deviceId: deviceId || null,
      number,
      votedAt: new Date().toISOString(),
    });
    return Response.json({ ok: true, message: "Vote recorded for #" + number + " — thanks!" });
  } catch (error) {
    console.error("Vote submission failed:", error);
    return Response.json({ error: "Could not record your vote. Please try again." }, { status: 500 });
  }
}
