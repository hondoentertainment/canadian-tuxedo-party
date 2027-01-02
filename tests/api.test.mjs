import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { createMemoryStore } from "../scripts/memory-store.mjs";
import { setBackend } from "../api/_lib/store.js";
import * as votes from "../api/vote.js";
import * as poll from "../api/poll.js";
import * as photos from "../api/photos.js";
import * as register from "../api/gallery-register.js";
import * as admin from "../api/gallery-admin.js";
import * as upload from "../api/upload.js";

const OPEN = "2999-01-01T00:00:00Z";
const CLOSED = "2000-01-01T00:00:00Z";
const BLOB = "https://store.public.blob.vercel-storage.com/gallery/a.jpg";
let store;

beforeEach(() => {
  store = createMemoryStore({ pageSize: 2 });
  setBackend(store);
  process.env.VOTE_CLOSE_TIME = OPEN;
  process.env.GALLERY_ADMIN_CODE = "secret";
  delete process.env.GALLERY_MODERATION;
});

function post(api, body, headers = {}) {
  return api.POST(
    new Request("http://test/api", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    })
  );
}
const get = async (api, headers = {}) => api.GET(new Request("http://test/api", { headers }));
const json = async (response) => (await response).json();
const host = { "x-admin-code": "secret" };

test("votes are counted past the storage page size", async () => {
  for (let i = 0; i < 5; i += 1) {
    assert.equal((await post(votes, { voter: "Guest " + i, number: i < 3 ? 7 : 12 })).status, 200);
  }
  const data = await json(get(votes));
  assert.equal(data.totalVotes, 5);
  assert.deepEqual(data.results, [{ number: 7, count: 3 }, { number: 12, count: 2 }]);
  assert.deepEqual(data.winners, [], "no winner is announced while voting is open");
});

test("a guest votes once, by name or by phone", async () => {
  assert.equal((await post(votes, { voter: "Dana", number: 3, deviceId: "phone-1" })).status, 200);
  assert.equal((await post(votes, { voter: "  DANA ", number: 4, deviceId: "phone-2" })).status, 409);
  assert.equal((await post(votes, { voter: "Someone", number: 4, deviceId: "phone-1" })).status, 409);
  assert.equal((await json(get(votes))).totalVotes, 1);
});

test("votes need a name and a real contestant number", async () => {
  for (const body of [{ number: 4 }, { voter: "A" }, { voter: "A", number: 0 }, { voter: "A", number: 100 }, { voter: "A", number: "7abc" }, null]) {
    assert.equal((await post(votes, body)).status, 400, JSON.stringify(body));
  }
});

test("a tie names every winner once voting closes", async () => {
  await post(votes, { voter: "A", number: 9 });
  await post(votes, { voter: "B", number: 2 });
  process.env.VOTE_CLOSE_TIME = CLOSED;
  assert.equal((await post(votes, { voter: "C", number: 2 })).status, 403);
  const data = await json(get(votes));
  assert.equal(data.closed, true);
  assert.deepEqual(data.winners.map((row) => row.number), [2, 9]);
});

test("broken storage is reported, not shown as no votes or no photos", async () => {
  setBackend({ ...store, list: async () => { throw new Error("down"); } });
  const silence = console.error;
  console.error = () => {};
  try {
    assert.equal((await get(votes)).status, 503);
    assert.equal((await get(photos)).status, 503);
    assert.equal((await get(poll, host)).status, 503);
  } finally {
    console.error = silence;
  }
});

test("poll answers are saved once per date and only the host can read them", async () => {
  assert.equal((await post(poll, { dates: [] })).status, 400);
  await post(poll, { name: "Ana", dates: ["May 1", "May 1", "May 8"], feedback: "x".repeat(5000) });
  await post(poll, { dates: ["May 8"] });
  assert.equal((await get(poll)).status, 401);
  assert.equal((await get(poll, { "x-admin-code": "wrong!" })).status, 401);
  const data = await json(get(poll, host));
  assert.equal(data.totalResponses, 2);
  assert.deepEqual(data.rankedDates, [{ date: "May 8", count: 2 }, { date: "May 1", count: 1 }]);
  assert.ok(data.entries.every((entry) => entry.feedback.length <= 2000));
});

test("nobody is the host while no code is set", async () => {
  process.env.GALLERY_ADMIN_CODE = "";
  assert.equal((await get(poll, { "x-admin-code": "" })).status, 401);
});

test("photos show at once, and the host can take one down", async () => {
  const saved = await json(post(register, { url: BLOB, contentType: "image/jpeg", name: "Lee" }));
  assert.equal(saved.pending, false);
  assert.equal((await json(get(photos))).photos.length, 1);
  assert.equal((await post(admin, { id: saved.id, action: "reject" })).status, 401);
  assert.equal((await post(admin, { id: saved.id, action: "reject" }, host)).status, 200);
  assert.equal((await json(get(photos))).photos.length, 0);
});

test("with moderation on, a photo waits for approval", async () => {
  process.env.GALLERY_MODERATION = "on";
  const saved = await json(post(register, { url: BLOB, contentType: "image/jpeg" }));
  assert.equal(saved.pending, true);
  assert.equal((await json(get(photos))).photos.length, 0);
  assert.equal((await json(get(admin, host))).pending.length, 1);
  await post(admin, { id: saved.id, action: "approve" }, host);
  assert.equal((await json(get(photos))).photos.length, 1);
});

test("the host can act on photos stored under the older random names", async () => {
  const photo = { id: "old-1", url: BLOB, name: "Lee", status: "pending", uploadedAt: "2026-05-31T00:00:00Z" };
  await store.put("gallery/old-1.json", JSON.stringify(photo), { addRandomSuffix: true });
  assert.equal((await post(admin, { id: "old-1", action: "approve" }, host)).status, 200);
  assert.equal(store.files.size, 1, "the record is changed in place");
  assert.equal((await json(get(admin, host))).shown.length, 1);
  assert.equal((await post(admin, { id: "old-1", action: "constructor" }, host)).status, 400);
  assert.equal((await post(admin, { id: "nope", action: "approve" }, host)).status, 404);
});

test("only files in this site's kind of storage can join the gallery", async () => {
  for (const url of ["https://evil.example/a.jpg", "javascript:alert(1)", "http://x.public.blob.vercel-storage.com/a.jpg", ""]) {
    assert.equal((await post(register, { url, contentType: "image/jpeg" })).status, 400, url);
  }
  assert.equal((await post(register, { url: BLOB, contentType: "text/html" })).status, 400);
});

test("a small photo uploads through the server and a page does not", async () => {
  const send = (file) => {
    const form = new FormData();
    form.append("file", file);
    form.append("name", "Lee");
    return upload.POST(new Request("http://test/api/upload", { method: "POST", body: form }));
  };
  assert.equal((await send(new File(["x"], "a.html", { type: "text/html" }))).status, 400);
  assert.equal((await send(new File([new Uint8Array(4 * 1024 * 1024 + 1)], "a.jpg", { type: "image/jpeg" }))).status, 413);
  assert.equal((await send(new File(["x"], "a.jpg", { type: "image/jpeg" }))).status, 200);
  assert.equal((await json(get(photos))).photos[0].name, "Lee");
});

test("a photo can carry a contestant number, and a bad one is dropped", async () => {
  const add = (contestant) => post(register, { url: BLOB, contentType: "image/jpeg", name: "Dana", contestant });
  for (const value of [7, "12", "", "7abc", 0, 100, undefined]) {
    assert.equal((await add(value)).status, 200, String(value));
  }
  const numbers = (await json(get(photos))).photos.map((photo) => photo.contestant);
  assert.deepEqual(numbers.filter((n) => n !== null).sort(), [12, 7]);
  assert.equal(numbers.length, 7);
});
