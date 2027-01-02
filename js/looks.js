/** Best Dressed contestants who have a photo: the newest gallery photo tagged with each number. */
(function (global) {
  "use strict";

  function isVideo(photo) {
    return photo.mediaType === "video" || String(photo.contentType || "").indexOf("video/") === 0;
  }

  /** Photos arrive newest first, so the first one seen for a number is the latest. */
  function byNumber(photos) {
    var looks = {};
    photos.forEach(function (photo) {
      if (photo.contestant != null && !looks[photo.contestant] && !isVideo(photo)) {
        looks[photo.contestant] = photo;
      }
    });
    return looks;
  }

  function numbers(looks) {
    return Object.keys(looks).map(Number).sort(function (a, b) {
      return a - b;
    });
  }

  function timeLeft(closesAt, now) {
    var minutes = Math.ceil((new Date(closesAt).getTime() - now) / 60000);
    if (!(minutes > 0)) return "";
    if (minutes === 1) return "1 minute";
    if (minutes < 60) return minutes + " minutes";
    var hours = Math.floor(minutes / 60);
    if (hours >= 24) return "";
    return hours + " hr" + (minutes % 60 ? " " + (minutes % 60) + " min" : "");
  }

  function votes(count) {
    return count + (count === 1 ? " vote" : " votes");
  }

  global.CTP_LOOKS = { byNumber: byNumber, numbers: numbers, isVideo: isVideo, timeLeft: timeLeft, votes: votes };
})(window);
