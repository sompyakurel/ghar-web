// GharSuga — live animated 3D Pixar Suga the Parrot for My Ghar (web).
// Mirrors iOS RiveSugaView.swift (SugaRiveDriver + Animated3DSugaView):
// - 4 aligned transparent 3D poses: idle, blink, talk (wings spread), eat (banana)
// - Autonomous natural blink loop (2.6–4.8s + occasional cute double-blink)
// - Autonomous perch life loop (5.2–8.8s: curious head tilt or playful 2-beat wing flap)
// - Gentle grounded breathing & perch sway (anchored at bottom claws)
// - Imperative triggers: tap(), talk(ms), eat(ms), celebrate(ms)
(function () {
  var SPRITES = {
    idle:  "assets/images/myghar/suga_3d_idle.png?v=2",
    blink: "assets/images/myghar/suga_3d_blink.png?v=2",
    talk:  "assets/images/myghar/suga_3d_talk.png?v=2",
    eat:   "assets/images/myghar/suga_3d_eat.png?v=2",
  };

  // Preload all 4 poses once so blinking & wing-flapping have zero hitch.
  Object.keys(SPRITES).forEach(function (k) {
    var img = new Image();
    img.src = SPRITES[k];
  });

  var els = [];
  var pose = "idle";        // "idle" | "talk" | "eat" | "celebrate"
  var isBlinking = false;
  var isIdleFlapping = false;
  var tiltDir = 0;          // -1 | 0 | 1
  var hopTimer = null;
  var poseTimer = null;
  var loopsStarted = false;

  function prune() {
    els = els.filter(function (el) { return el && el.isConnected; });
  }

  function currentSrc() {
    if (pose === "eat") return SPRITES.eat;
    if (pose === "talk" || pose === "celebrate") return SPRITES.talk;
    if (isIdleFlapping) return SPRITES.talk;
    if (isBlinking) return SPRITES.blink;
    return SPRITES.idle;
  }

  function syncAll() {
    prune();
    var src = currentSrc();
    var flapping = pose === "talk" || pose === "celebrate" || isIdleFlapping;
    var eating = pose === "eat";
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.getAttribute("src") !== src) el.setAttribute("src", src);
      el.classList.toggle("suga-flapping", flapping);
      el.classList.toggle("suga-eating", eating);
      el.classList.toggle("suga-tilt-left", !flapping && !eating && tiltDir < 0);
      el.classList.toggle("suga-tilt-right", !flapping && !eating && tiltDir > 0);
    }
  }

  function pulseHop() {
    prune();
    for (var i = 0; i < els.length; i++) {
      els[i].classList.remove("suga-hop");
      void els[i].offsetWidth;
      els[i].classList.add("suga-hop");
    }
    clearTimeout(hopTimer);
    hopTimer = setTimeout(function () {
      prune();
      for (var i = 0; i < els.length; i++) els[i].classList.remove("suga-hop");
    }, 280);
  }

  function setTemporaryPose(nextPose, durationMs) {
    clearTimeout(poseTimer);
    pose = nextPose;
    isBlinking = false;
    isIdleFlapping = false;
    tiltDir = 0;
    syncAll();
    poseTimer = setTimeout(function () {
      pose = "idle";
      syncAll();
    }, durationMs);
  }

  function startLoops() {
    if (loopsStarted) return;
    loopsStarted = true;

    // 1. Autonomous natural blink loop (2.6–4.8s + 25% double-blink)
    (function blinkLoop() {
      var wait = 2600 + Math.random() * 2200;
      setTimeout(function () {
        if (pose === "idle" && !isIdleFlapping && els.length > 0) {
          isBlinking = true;
          syncAll();
          setTimeout(function () {
            isBlinking = false;
            syncAll();
            if (Math.random() < 0.25) {
              setTimeout(function () {
                if (pose === "idle" && !isIdleFlapping) {
                  isBlinking = true;
                  syncAll();
                  setTimeout(function () {
                    isBlinking = false;
                    syncAll();
                    blinkLoop();
                  }, 135);
                } else {
                  blinkLoop();
                }
              }, 130);
            } else {
              blinkLoop();
            }
          }, 145);
        } else {
          blinkLoop();
        }
      }, wait);
    })();

    // 2. Autonomous wing-flap & curious head-tilt loop (5.2–8.8s)
    (function perchLifeLoop() {
      var wait = 5200 + Math.random() * 3600;
      setTimeout(function () {
        if (pose === "idle" && els.length > 0) {
          if (Math.random() < 0.34) {
            // Curious head tilt for ~1.8s
            tiltDir = Math.random() < 0.5 ? -1 : 1;
            syncAll();
            setTimeout(function () {
              tiltDir = 0;
              syncAll();
              perchLifeLoop();
            }, 1800);
          } else {
            // Playful 2-beat wing flap on the perch
            isBlinking = false;
            isIdleFlapping = true;
            syncAll();
            setTimeout(function () {
              isIdleFlapping = false;
              syncAll();
              perchLifeLoop();
            }, 720);
          }
        } else {
          perchLifeLoop();
        }
      }, wait);
    })();
  }

  var api = {
    SPRITES: SPRITES,
    register: function (imgEl) {
      if (!imgEl) return;
      prune();
      if (els.indexOf(imgEl) === -1) els.push(imgEl);
      syncAll();
      startLoops();
    },
    tap: function () {
      pulseHop();
      setTemporaryPose("talk", 900);
    },
    talk: function (durationMs) {
      pulseHop();
      setTemporaryPose("talk", durationMs || 1600);
    },
    eat: function (durationMs) {
      pulseHop();
      setTemporaryPose("eat", durationMs || 2100);
    },
    celebrate: function (durationMs) {
      pulseHop();
      setTemporaryPose("celebrate", durationMs || 1900);
    },
  };

  window.GharSuga = api;

  // Auto-register any .suga-sprite already rendered before this deferred script ran.
  function scanExisting() {
    var nodes = document.querySelectorAll(".suga-sprite");
    for (var i = 0; i < nodes.length; i++) api.register(nodes[i]);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scanExisting);
  } else {
    scanExisting();
  }
})();
