(function (global) {
  "use strict";

  global.CTP = {
    SITE_URL: "https://canadian-tuxedo-party.vercel.app",
    PARTY_DATE: "2026-05-30T18:30:00-07:00",
    PARTY_END: "2026-05-30T22:00:00-07:00",
    VOTE_CLOSE_TIME: "2026-05-30T21:00:00-07:00",
    // Months offered in the next-party poll. The poll lists their coming Saturdays.
    POLL_MONTHS: [8, 9],
    VOTE_MAX_NUMBER: 99,
    VOTE_TAG_COUNT: 30,
    SHARE_MESSAGE:
      "Canadian Tuxedo Party — Saturday May 30 at 6:30 PM! Scan for games, photos, and best-dressed voting: https://canadian-tuxedo-party.vercel.app",
    OG_IMAGE: "https://canadian-tuxedo-party.vercel.app/assets/poster-og.jpg",
  };

  // Hides invite-only parts of a page (data-before-party) once the night has passed.
  if (Date.now() >= new Date(global.CTP.PARTY_END).getTime()) {
    document.documentElement.classList.add("party-over");
  }
})(window);
