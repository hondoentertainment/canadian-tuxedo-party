import { isModerationEnabled } from "./admin.js";
import { cleanText, saveRecord } from "./store.js";
import { mediaTypeFor } from "./upload-config.js";
import { getMaxNumber, parseContestantNumber } from "./votes.js";

/** The newest record for each photo, with an approved copy beating a pending one. */
export function dedupePhotos(photos) {
  const byId = new Map();
  const rank = (photo) => [photo.status === "approved" ? 1 : 0, Date.parse(photo.uploadedAt) || 0];
  for (const photo of photos) {
    if (!photo || !photo.id) continue;
    const existing = byId.get(photo.id);
    if (existing) {
      const [a, b] = [rank(photo), rank(existing)];
      if (a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])) continue;
    }
    byId.set(photo.id, photo);
  }
  return [...byId.values()];
}

/** What guests may see. While moderation is on, that leaves out photos nobody approved. */
export function visiblePhotos(photos, moderated = isModerationEnabled()) {
  return dedupePhotos(photos)
    .filter((photo) => photo.status !== "rejected" && !(moderated && photo.status === "pending"))
    .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
}

/** A wrong number leaves the photo in the gallery, just not on the runway. */
function contestantNumber(value) {
  const number = parseContestantNumber(value);
  return number >= 1 && number <= getMaxNumber() ? number : null;
}

export async function saveGalleryEntry({ id, url, name, caption, contentType, contestant }) {
  const pending = isModerationEnabled();
  const photo = {
    id,
    url,
    name: cleanText(name, 80) || "Anonymous",
    caption: cleanText(caption, 200),
    contestant: contestantNumber(contestant),
    contentType,
    mediaType: mediaTypeFor(contentType),
    uploadedAt: new Date().toISOString(),
    status: pending ? "pending" : "approved",
  };
  await saveRecord(`gallery/${id}.json`, photo);

  const kind = photo.mediaType === "video" ? "Video" : "Photo";
  return {
    ...photo,
    pending,
    message: pending
      ? "Upload submitted for review — it will appear once approved."
      : kind + " added to the gallery!",
  };
}
