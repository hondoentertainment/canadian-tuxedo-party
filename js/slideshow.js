/**
 * The TV. Shows new photos as they arrive, and every few photos a card for the
 * Best Dressed vote. When voting closes it counts down and reveals the winner.
 */
(function () {
  "use strict";

  var PHOTO_MS = 8000;
  var VIDEO_MS = 20000;
  var CARD_MS = 12000;
  var WINNER_MS = 30000;
  var PHOTOS_PER_CARD = 4;
  var REFRESH_MS = 15000;
  var COUNTDOWN_FROM = 5;

  var Looks = window.CTP_LOOKS;
  var $ = function (id) {
    return document.getElementById(id);
  };
  var image = $("slideshow-image");
  var video = $("slideshow-video");
  var caption = $("slideshow-caption");
  var empty = $("slideshow-empty");
  var status = $("slideshow-status");
  var pauseBtn = $("slideshow-pause");
  var voteCard = $("slideshow-vote");
  var winnerCard = $("slideshow-winner");

  var photos = [];
  var looks = {};
  var vote = null;
  var currentId = null;
  var arrivals = [];
  var sinceCard = 0;
  var paused = false;
  var revealing = false;
  var timer = null;

  function show(element, visible) {
    element.classList.toggle("is-hidden", !visible);
  }

  function clearStage() {
    [image, video, caption, empty, voteCard, winnerCard].forEach(function (element) {
      show(element, false);
    });
    video.pause();
    video.removeAttribute("src");
  }

  function wait(ms) {
    clearTimeout(timer);
    if (!paused) {
      timer = setTimeout(next, ms);
    }
  }

  function position() {
    return photos.findIndex(function (photo) {
      return photo.id === currentId;
    });
  }

  function updateStatus() {
    var at = position();
    status.textContent = photos.length
      ? (at >= 0 ? at + 1 + " of " : "") + photos.length + (paused ? " · paused" : "")
      : "Waiting for the first photo…";
  }

  function showPhoto(photo) {
    clearStage();
    currentId = photo.id;
    sinceCard += 1;
    var isVideo = Looks.isVideo(photo);
    if (isVideo) {
      video.src = photo.url;
      video.play().catch(function () {
        /* Some browsers need a tap first; the controls stay on screen. */
      });
    } else {
      image.src = photo.url;
      image.alt = photo.caption || "Photo by " + (photo.name || "a guest");
    }
    show(isVideo ? video : image, true);

    var words = [photo.caption || (photo.name ? (isVideo ? "Video" : "Photo") + " by " + photo.name : "")];
    if (photo.contestant != null) {
      words.unshift("Contestant #" + photo.contestant);
    }
    caption.textContent = words.filter(Boolean).join(" · ");
    show(caption, caption.textContent !== "");
    updateStatus();
    wait(isVideo ? VIDEO_MS : PHOTO_MS);
  }

  function lineUp(container, numbers) {
    container.textContent = "";
    numbers.forEach(function (number) {
      if (!looks[number]) return;
      var figure = document.createElement("figure");
      var img = document.createElement("img");
      img.src = looks[number].url;
      img.alt = "Contestant number " + number;
      var label = document.createElement("figcaption");
      label.textContent = "#" + number;
      figure.append(img, label);
      container.appendChild(figure);
    });
  }

  function showVoteCard() {
    clearStage();
    var left = Looks.timeLeft(vote.closesAt, Date.now());
    $("slideshow-vote-time").textContent = left ? "Voting closes in " + left : "Scan to vote";
    $("slideshow-vote-count").textContent = vote.totalVotes ? Looks.votes(vote.totalVotes) + " so far" : "Cast the first vote";
    // A different few contestants each time, so everyone gets on the TV.
    var everyone = Looks.numbers(looks);
    var start = everyone.length ? Math.floor(Date.now() / CARD_MS) % everyone.length : 0;
    lineUp($("slideshow-vote-looks"), everyone.slice(start).concat(everyone.slice(0, start)).slice(0, 4));
    show(voteCard, true);
    wait(CARD_MS);
  }

  function showWinner() {
    clearStage();
    var winners = vote.winners;
    $("slideshow-winner-title").textContent = winners.length > 1 ? "It’s a tie!" : "Best Dressed";
    $("slideshow-winner-name").textContent = winners
      .map(function (winner) {
        return winner.number != null ? "#" + winner.number : winner.nominee;
      })
      .join(" & ");
    $("slideshow-winner-count").textContent = Looks.votes(winners[0].count) + (winners.length > 1 ? " each" : "");
    lineUp(
      $("slideshow-winner-looks"),
      winners
        .map(function (winner) {
          return winner.number;
        })
        .slice(0, 4)
    );
    show(winnerCard, true);
    wait(WINNER_MS);
  }

  function reveal() {
    revealing = true;
    clearTimeout(timer);
    clearStage();
    var left = COUNTDOWN_FROM;
    $("slideshow-winner-title").textContent = "And the winner is…";
    $("slideshow-winner-count").textContent = "";
    $("slideshow-winner-looks").textContent = "";
    show(winnerCard, true);
    (function tick() {
      if (left === 0) {
        revealing = false;
        winnerCard.classList.add("is-revealed");
        showWinner();
        return;
      }
      $("slideshow-winner-name").textContent = String(left);
      left -= 1;
      setTimeout(tick, 1000);
    })();
  }

  function cardReady() {
    return vote && (vote.closed ? vote.winners.length > 0 : Looks.timeLeft(vote.closesAt, Date.now()) !== "");
  }

  function step(by) {
    if (!photos.length) {
      clearStage();
      if (cardReady()) {
        sinceCard = 0;
        (vote.closed ? showWinner : showVoteCard)();
      } else {
        show(empty, true);
      }
      updateStatus();
      return;
    }
    var at = position();
    showPhoto(photos[(Math.max(at, by > 0 ? -1 : 0) + by + photos.length) % photos.length]);
  }

  function next() {
    if (revealing) return;
    if (arrivals.length) {
      showPhoto(arrivals.shift());
    } else if (sinceCard >= PHOTOS_PER_CARD && cardReady()) {
      sinceCard = 0;
      (vote.closed ? showWinner : showVoteCard)();
    } else {
      step(1);
    }
  }

  function getJson(path) {
    return fetch(path).then(function (response) {
      if (!response.ok) throw new Error("Unavailable");
      return response.json();
    });
  }

  function refreshPhotos() {
    return getJson("/api/photos").then(function (data) {
      var known = {};
      photos.forEach(function (photo) {
        known[photo.id] = true;
      });
      var first = photos.length === 0;
      photos = data.photos || [];
      looks = Looks.byNumber(photos);
      var still = {};
      photos.forEach(function (photo) {
        still[photo.id] = true;
      });
      // A photo the host took down must not come up, or stay up.
      arrivals = arrivals.filter(function (photo) {
        return still[photo.id];
      });
      if (!first) {
        photos
          .filter(function (photo) {
            return !known[photo.id];
          })
          .reverse()
          .forEach(function (photo) {
            arrivals.push(photo);
          });
      }
      if (!revealing && (first || (currentId && !still[currentId]))) step(1);
      updateStatus();
    });
  }

  function refreshVote() {
    return getJson("/api/vote").then(function (data) {
      var justClosed = vote && !vote.closed && data.closed;
      vote = data;
      if (justClosed && vote.winners.length) reveal();
    });
  }

  function refresh() {
    return Promise.allSettled([refreshVote(), refreshPhotos()]).then(function (results) {
      if (results[1].status === "rejected") {
        status.textContent = "Could not load photos. Trying again…";
      }
      if (!photos.length && !revealing) step(1);
    });
  }

  function keepScreenOn() {
    if (navigator.wakeLock && document.visibilityState === "visible") {
      navigator.wakeLock.request("screen").catch(function () {
        /* The TV's own settings decide then. */
      });
    }
  }

  $("slideshow-next").addEventListener("click", next);
  $("slideshow-prev").addEventListener("click", function () {
    if (!revealing) step(-1);
  });
  pauseBtn.addEventListener("click", function () {
    paused = !paused;
    pauseBtn.textContent = paused ? "Play" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(paused));
    updateStatus();
    wait(PHOTO_MS);
  });
  $("slideshow-stage").addEventListener("click", function (event) {
    if (event.target !== video && window.matchMedia("(pointer: fine)").matches) next();
  });

  keepScreenOn();
  document.addEventListener("visibilitychange", keepScreenOn);
  refresh();
  setInterval(refresh, REFRESH_MS);
})();
