// GharBhunte — one interactive Rive Bhunte, shared by every page.
//
// The live pet lives in a published .riv file (assets/rive/bhunte.riv for
// the Young dog, assets/rive/puppy.riv for the Puppy stage). Each page
// mounts its own independent copy of him into a <canvas> placed next to
// its static <img> (the img is the fallback). When the .riv loads, the
// canvas shows and the img hides; when it fails (no .riv published yet,
// offline, runtime blocked), the static image stays and nothing breaks.
// The page's own tap behaviour (voice, bark) is passed in as onTap; the
// Rive state machine ("Pet") already fires its Pet animation on a canvas
// tap, and celebrate()/pet() fire the triggers from code.
//
// Options: src (the .riv URL, default bhunte.riv), canvasId (default
// imgId + "-rive"), deferShow (if true, onLoad only marks ready and calls
// onReady — the page controls canvas/img visibility itself, e.g. My Ghar
// which swaps between two .riv files by dog stage).
//
// State machine "Pet" — triggers: celebrate, pet.
// The artboard has no background fill, so the canvas is transparent and
// Bhunte shows on the page behind it (the room), not in a card.
(function () {
  var DEFAULT_SRC = "assets/rive/bhunte.riv?v=5";
  var STATE_MACHINE = "Pet";

  function mount(imgId, opts) {
    opts = opts || {};
    var img = document.getElementById(imgId);
    // No-op handle: the page keeps working on its static image.
    var api = { ready: false, celebrate: function () {}, pet: function () {}, walk: function () {}, sleep: function () {}, eat: function () {}, hasInput: function () { return false; }, pause: function () {}, play: function () {}, resize: function () {} };
    if (!img) return api;
    if (!window.rive || !window.rive.Rive) return api;

    var canvas = document.createElement("canvas");
    canvas.id = opts.canvasId || (imgId + "-rive");
    canvas.className = img.className; // same sizing/positioning as the img
    canvas.width = 500;
    canvas.height = 500;
    canvas.style.aspectRatio = "1 / 1";
    canvas.setAttribute("aria-label", img.getAttribute("alt") || "Bhunte the dog");
    canvas.setAttribute("role", "button");
    canvas.setAttribute("tabindex", "0");
    canvas.style.cursor = "pointer";
    // No background or border-radius: the .riv artboard is transparent,
    // so Bhunte shows on the page behind the canvas (the room), not in
    // a cream card.
    canvas.style.display = "none"; // shown only once the .riv has loaded
    img.parentNode.insertBefore(canvas, img.nextSibling);

    var r = null;
    var ro = null;
    var io = null;
    var pausedByOwner = false;
    var pendingCelebrate = false;
    var pendingWalk = null;

    function fire(name) {
      if (!api.ready || !r) return;
      try {
        var inputs = r.stateMachineInputs(STATE_MACHINE) || [];
        for (var i = 0; i < inputs.length; i++) {
          if (inputs[i].name === name) { inputs[i].fire(); return; }
        }
      } catch (e) {}
    }
    // Boolean inputs (the grown-up dog's "walk" — true while he roams).
    // Rives without that input (Puppy, Young) just ignore it.
    function setBool(name, value) {
      if (!api.ready || !r) return;
      try {
        var inputs = r.stateMachineInputs(STATE_MACHINE) || [];
        for (var i = 0; i < inputs.length; i++) {
          if (inputs[i].name === name) { inputs[i].value = !!value; return; }
        }
      } catch (e) {}
    }
    api.celebrate = function () {
      if (api.ready) fire("celebrate");
      else pendingCelebrate = true; // fire it once the .riv arrives
    };
    api.pet = function () { fire("pet"); };
    api.walk = function (on) {
      if (api.ready) setBool("walk", on);
      else pendingWalk = !!on; // apply once the .riv arrives
    };
    api.sleep = function (on) {
      if (api.ready) setBool("sleep", on);
    };
    api.eat = function () {
      if (api.ready) fire("eat");
    };
    api.hasInput = function (name) {
      if (!api.ready || !r) return false;
      try {
        var inputs = r.stateMachineInputs(STATE_MACHINE) || [];
        for (var i = 0; i < inputs.length; i++) {
          if (inputs[i].name === name) return true;
        }
      } catch (e) {}
      return false;
    };
    // Re-sync the Rive drawing surface to the canvas's current size.
    // Must run AFTER the canvas is visible and sized — resizing while it
    // is display:none gives a 0x0 surface and the dog never draws.
    api.resize = function () {
      try {
        if (r && canvas.offsetWidth > 0 && canvas.offsetHeight > 0) {
          r.resizeDrawingSurfaceToCanvas();
        }
      } catch (e) {}
    };
    api.pause = function () {
      pausedByOwner = true;
      try { if (r) r.pause(); } catch (e) {}
    };
    api.play = function () {
      pausedByOwner = false;
      try { if (r) r.play(); } catch (e) {}
    };

    try {
      var riveOpts = {
        src: opts.src || DEFAULT_SRC,
        canvas: canvas,
        stateMachine: STATE_MACHINE,
        autoplay: true,
        autoBind: true,
        onLoad: function () {
          api.ready = true;
          if (!opts.deferShow) {
            // Show the canvas only if the img is currently visible (a page
            // may hide its dog, e.g. My Ghar's mission lock), then hide
            // the img so only the live dog shows.
            canvas.style.display = img.style.display === "none" ? "none" : "";
            img.style.display = "none";
            // Resize AFTER the canvas is visible and has a size. Resizing
            // while it is display:none gives a 0x0 surface and the dog
            // never draws (the canvas stays blank).
            api.resize();
          }
          if (window.ResizeObserver) {
            ro = new ResizeObserver(function () { api.resize(); });
            ro.observe(canvas);
          }
          if (window.IntersectionObserver) {
            io = new IntersectionObserver(function (entries) {
              var vis = entries[0] && entries[0].isIntersecting;
              if (!r) return;
              try {
                if (vis && !pausedByOwner) r.play();
                else r.pause();
              } catch (e) {}
            }, { threshold: 0.01 });
            io.observe(canvas);
          }
          if (pendingCelebrate) { pendingCelebrate = false; fire("celebrate"); }
          if (pendingWalk !== null) { var w = pendingWalk; pendingWalk = null; setBool("walk", w); }
          if (opts.onReady) opts.onReady(api);
        },
        onLoadError: function () {
          // No .riv yet (or it failed) — keep the static image.
          if (ro) ro.disconnect();
          if (io) io.disconnect();
          if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
          img.style.display = "";
          if (opts.onError) opts.onError();
        },
      };
      if (window.rive.Layout && window.rive.Fit && window.rive.Alignment) {
        riveOpts.layout = new window.rive.Layout({
          fit: window.rive.Fit.Contain,
          alignment: window.rive.Alignment.Center,
        });
      }
      r = new window.rive.Rive(riveOpts);
    } catch (e) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      img.style.display = "";
      return api;
    }

    function triggerTap() {
      canvas.classList.remove("bounce");
      void canvas.offsetWidth;
      canvas.classList.add("bounce");
      api.pet();
      if (opts.onTap) opts.onTap();
    }
    canvas.addEventListener("pointerdown", function (e) {
      if (e && e.button !== undefined && e.button > 0) return; // primary button / touch only
      triggerTap();
    });
    canvas.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerTap();
      }
    });
    return api;
  }

  window.GharBhunte = { mount: mount };
})();
