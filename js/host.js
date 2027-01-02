(function () {
  "use strict";

  var STORAGE_KEY = "ctp-host-checklist";
  var adminCode = sessionStorage.getItem("ctp-admin-code") || "";

  var codeForm = document.getElementById("host-code-form");
  var codeInput = document.getElementById("host-code");
  var dashboard = document.getElementById("host-dashboard");
  var status = document.getElementById("host-status");
  var systemStatus = document.getElementById("host-system-status");
  var voteStatus = document.getElementById("host-vote-status");
  var voteLeaderboard = document.getElementById("host-vote-leaderboard");
  var checklist = document.getElementById("host-checklist");
  var shareMessage = document.getElementById("host-share-message");
  var copyInviteBtn = document.getElementById("host-copy-invite");

  var defaultItems = [
    "Set GALLERY_ADMIN_CODE in Vercel for host tools (poll results)",
    "Print QR sign and post at Woodlawn entrance",
    "Print contestant number tags and hand out at the door",
    "Test gallery upload on phone over cellular",
    "Test Best Dressed vote by contestant number on phone",
    "Open the TV page: photos, the vote, and the winner at closing time",
    "Ask contestants to add a photo with their number",
    "Bookmark Name That Canadian full-screen for TV",
  ];

  function setStatus(message, type) {
    if (!status) {
      return;
    }
    status.textContent = message;
    status.className = "form-note" + (type ? " form-note--" + type : "");
  }

  function formatContestant(item) {
    if (item.number != null) {
      return "#" + item.number;
    }
    return item.nominee || "Unknown";
  }

  function loadChecks() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch (error) {
      return {};
    }
  }

  function saveChecks(checks) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(checks));
  }

  function renderChecklist() {
    if (!checklist) {
      return;
    }

    var checks = loadChecks();
    checklist.innerHTML = "";

    defaultItems.forEach(function (label, index) {
      var id = "host-check-" + index;
      var item = document.createElement("label");
      item.className = "host-check";
      item.innerHTML =
        '<input type="checkbox" id="' +
        id +
        '"' +
        (checks[id] ? " checked" : "") +
        ">" +
        "<span>" +
        label +
        "</span>";
      checklist.appendChild(item);
    });

    checklist.querySelectorAll("input").forEach(function (input) {
      input.addEventListener("change", function () {
        var next = loadChecks();
        next[input.id] = input.checked;
        saveChecks(next);
      });
    });
  }

  function renderLeaderboard(results) {
    if (!voteLeaderboard) {
      return;
    }

    var top = (results || []).slice(0, 3);
    if (!top.length) {
      voteLeaderboard.classList.add("is-hidden");
      voteLeaderboard.innerHTML = "";
      return;
    }

    voteLeaderboard.innerHTML = "";
    top.forEach(function (item, index) {
      var row = document.createElement("li");
      row.textContent =
        (index + 1) + ". " + formatContestant(item) + " — " + item.count + (item.count === 1 ? " vote" : " votes");
      voteLeaderboard.appendChild(row);
    });
    voteLeaderboard.classList.remove("is-hidden");
  }

  function loadSystemStatus() {
    if (!systemStatus) {
      return;
    }

    fetch("/api/status")
      .then(function (response) {
        return response.json();
      })
      .then(function (data) {
        var parts = [];
        parts.push("Gallery uploads publish instantly.");
        parts.push(
          data.voteClosed
            ? "Voting is closed."
            : "Voting open until " +
                new Date(data.voteCloseTime).toLocaleString("en-US", {
                  weekday: "short",
                  hour: "numeric",
                  minute: "2-digit",
                }) +
                "."
        );
        systemStatus.textContent = parts.join(" ");
      })
      .catch(function () {
        systemStatus.textContent = "Could not load system status.";
      });
  }

  function loadVoteStatus() {
    if (!voteStatus) {
      return;
    }

    fetch("/api/vote")
      .then(function (response) {
        return response.json();
      })
      .then(function (data) {
        if (data.error) {
          throw new Error(data.error);
        }

        if (data.closed && data.winners.length) {
          voteStatus.textContent =
            "Voting closed. " +
            (data.winners.length > 1 ? "Tied: " : "Winner: ") +
            data.winners.map(formatContestant).join(" and ") +
            " (" +
            data.winners[0].count +
            (data.winners[0].count === 1 ? " vote" : " votes") +
            (data.winners.length > 1 ? " each)" : ")");
          renderLeaderboard(data.results);
          return;
        }

        if (data.closed) {
          voteStatus.textContent = "Voting is closed. No votes were cast.";
          renderLeaderboard([]);
          return;
        }

        voteStatus.textContent =
          "Voting open — " +
          (data.totalVotes === 1 ? "1 vote" : data.totalVotes + " votes") +
          " so far. Closes " +
          new Date(data.closesAt).toLocaleString("en-US", {
            weekday: "short",
            hour: "numeric",
            minute: "2-digit",
          }) +
          ".";
        renderLeaderboard(data.results);
      })
      .catch(function () {
        voteStatus.textContent = "Vote status unavailable.";
      });
  }

  if (shareMessage) {
    shareMessage.textContent =
      window.CTP && window.CTP.SHARE_MESSAGE
        ? window.CTP.SHARE_MESSAGE
        : "Canadian Tuxedo Party: https://canadian-tuxedo-party.vercel.app";
  }

  if (copyInviteBtn) {
    copyInviteBtn.addEventListener("click", function () {
      var message = shareMessage ? shareMessage.textContent : "";
      if (!message || !navigator.clipboard) {
        return;
      }
      navigator.clipboard.writeText(message).then(function () {
        copyInviteBtn.textContent = "Copied!";
        setTimeout(function () {
          copyInviteBtn.textContent = "Copy invite text";
        }, 2000);
      });
    });
  }

  if (codeForm && codeInput) {
    if (adminCode) {
      codeInput.value = adminCode;
      if (dashboard) {
        dashboard.classList.remove("is-hidden");
      }
    }

    codeForm.addEventListener("submit", function (event) {
      event.preventDefault();
      adminCode = codeInput.value.trim();
      if (!adminCode) {
        setStatus("Enter the host admin code.", "error");
        return;
      }

      fetch("/api/poll", { headers: { "x-admin-code": adminCode } })
        .then(function (response) {
          return response.json().then(function (data) {
            if (!response.ok) {
              throw new Error(data.error || "Invalid admin code.");
            }
            return data;
          });
        })
        .then(function () {
          sessionStorage.setItem("ctp-admin-code", adminCode);
          if (dashboard) {
            dashboard.classList.remove("is-hidden");
          }
          setStatus("Host dashboard unlocked.", "success");
          loadSystemStatus();
          loadVoteStatus();
        })
        .catch(function (error) {
          setStatus(error.message, "error");
        });
    });
  }

  renderChecklist();
  loadSystemStatus();
  loadVoteStatus();
  setInterval(loadVoteStatus, 30000);
  setInterval(loadSystemStatus, 60000);
})();
