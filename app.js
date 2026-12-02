// ReHabCam main app: screens, camera tracking, quiz and progress.
(() => {
  "use strict";

  const cfg = window.REHABCAM_CONFIG;
  const EX = window.EXERCISES;
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = (d) => new Date(d).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const nameOf = (id) => (EX.find((e) => e.id === id) || { name: id }).name;

  const cloudConfigured = !!(cfg.SUPABASE_URL && !cfg.SUPABASE_URL.startsWith("YOUR_") && window.supabase);

  let db = cloudConfigured ? window.SupabaseDB : window.LocalDB;
  let user = null;
  let progress = {}; // exercise_id -> { unlocked, completed }
  let current = null; // exercise being studied
  let quizState = null;
  let authMode = "login";

  const practice = {
    running: false,
    detector: null,
    stream: null,
    counter: null,
    smoother: null,
    raf: null,
    side: null,
    holdUntil: 0,
  };

  // ---------------------------------------------------------------- views

  function showView(name) {
    if (name !== "practice") stopCamera();
    document.querySelectorAll(".view").forEach((v) => (v.hidden = v.id !== "view-" + name));
    document.querySelectorAll("#nav button").forEach((b) => {
      const active = b.dataset.view === name || (name === "lesson" && b.dataset.view === "learn");
      b.classList.toggle("active", active);
    });
    window.scrollTo(0, 0);
  }

  function setBanner(text) {
    $("modeBanner").textContent = text || "";
    $("modeBanner").hidden = !text;
  }

  // ---------------------------------------------------------------- start up

  async function boot() {
    try {
      await db.init(cfg);
      user = await db.getUser();
      if (!user && db === window.LocalDB) user = await db.loginGuest();
    } catch (err) {
      console.error(err);
    }
    if (user) await enterApp();
    else showAuth();
  }

  function showAuth() {
    $("nav").hidden = true;
    $("userbox").hidden = true;
    setBanner("");
    setAuthMode("login");
    showView("auth");
  }

  async function enterApp() {
    $("userName").textContent = user.name;
    $("nav").hidden = false;
    $("userbox").hidden = false;

    const isGuest = db === window.LocalDB;
    $("logoutBtn").textContent = isGuest ? (cloudConfigured ? "Exit guest mode" : "Reset") : "Log out";
    $("logoutBtn").hidden = isGuest && !cloudConfigured ? true : false;
    if (isGuest) {
      setBanner(
        "Guest mode: your progress is saved in this browser only." +
          (cloudConfigured ? "" : " Add your Supabase keys in config.js to turn on accounts.")
      );
    } else {
      setBanner("");
    }

    try {
      progress = await db.getProgress();
    } catch (err) {
      console.error(err);
      progress = {};
    }
    renderModules();
    showView("learn");
  }

  // ---------------------------------------------------------------- sign in / sign up

  function setAuthMode(mode) {
    authMode = mode;
    const signup = mode === "signup";
    $("signupFields").hidden = !signup;
    $("authSubmit").textContent = signup ? "Create account" : "Log in";
    $("authToggle").textContent = signup ? "I already have an account" : "Create an account";
    $("authPassword").autocomplete = signup ? "new-password" : "current-password";
    setAuthMsg("");
  }

  function setAuthMsg(text, info) {
    $("authMsg").textContent = text;
    $("authMsg").classList.toggle("info", !!info);
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;
    if (!email || password.length < 6) {
      setAuthMsg("Enter your email and a password of at least 6 characters.");
      return;
    }
    if (!cloudConfigured) {
      setAuthMsg("Accounts are not set up yet. Add your Supabase keys in config.js, or try as a guest.");
      return;
    }
    $("authSubmit").disabled = true;
    try {
      if (authMode === "signup") {
        const name = $("authName").value.trim() || email.split("@")[0];
        await db.signUp(email, password, name, $("authAge").value);
      } else {
        await db.signIn(email, password);
      }
      user = await db.getUser();
      await enterApp();
    } catch (err) {
      setAuthMsg(err.message, err.message.startsWith("Account created"));
    } finally {
      $("authSubmit").disabled = false;
    }
  }

  async function handleGuest() {
    db = window.LocalDB;
    await db.init(cfg);
    user = await db.loginGuest();
    await enterApp();
  }

  async function handleLogout() {
    stopCamera();
    await db.signOut();
    user = null;
    progress = {};
    db = cloudConfigured ? window.SupabaseDB : window.LocalDB;
    if (db === window.LocalDB) {
      localStorage.removeItem("rehabcam_guest_data");
      user = await db.loginGuest();
      await enterApp();
    } else {
      showAuth();
    }
  }

  // ---------------------------------------------------------------- modules and lessons

  function isUnlocked(i) {
    const ex = EX[i];
    return i === 0 || !!(progress[ex.id] && progress[ex.id].unlocked) || !!(progress[EX[i - 1].id] && progress[EX[i - 1].id].completed);
  }
  function statusOf(i) {
    if (progress[EX[i].id] && progress[EX[i].id].completed) return "completed";
    return isUnlocked(i) ? "open" : "locked";
  }

  function renderModules() {
    const done = EX.filter((e) => progress[e.id] && progress[e.id].completed).length;
    $("moduleSummary").textContent =
      done + " of " + EX.length + " modules completed. Learn the exercise, practise with the camera, then pass the quiz to unlock the next one.";
    const labels = { completed: "Completed", open: "Ready", locked: "Pass the previous quiz to unlock" };
    $("moduleList").innerHTML = EX.map((ex, i) => {
      const st = statusOf(i);
      return (
        '<li class="module ' + st + '">' +
        '<span class="idx">' + (i + 1) + "</span>" +
        "<div><h3>" + esc(ex.name) + "</h3><p>" + esc(ex.area) + " exercise, " + ex.targetReps + " repetitions</p></div>" +
        '<span class="status">' + labels[st] + "</span>" +
        '<button class="btn' + (st === "open" ? " primary" : "") + '" data-open="' + ex.id + '"' + (st === "locked" ? " disabled" : "") + ">" +
        (st === "completed" ? "Review" : "Start") + "</button></li>"
      );
    }).join("");
  }

  function openLesson(id) {
    current = EX.find((e) => e.id === id);
    const video = current.video
      ? '<iframe src="' + esc(current.video) + '" title="Demo video: ' + esc(current.name) + '" allowfullscreen loading="lazy"></iframe>'
      : '<div class="video-placeholder">The demo video for this exercise goes here. Add its embed link in exercises.js.</div>';

    $("lessonBody").innerHTML =
      "<h1>" + esc(current.name) + "</h1>" +
      '<p class="lead">' + esc(current.purpose) + "</p>" +
      '<div class="lesson-grid"><div>' +
      "<h2>How to do it</h2><ol>" + current.steps.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ol>" +
      "<h2>Common mistakes</h2><ul>" + current.mistakes.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ul>" +
      '<div class="callout"><b>Safety.</b> ' + esc(current.safety) + "</div>" +
      '</div><div class="video-box">' + video +
      '<p class="muted" style="margin-top:.75rem"><b>Camera setup.</b> ' + esc(current.setup) + "</p></div></div>" +
      '<div class="actions">' +
      '<button class="btn primary" data-action="practice">Practise with the camera</button>' +
      '<button class="btn" data-action="quiz">Take the quiz</button></div>';
    showView("lesson");
  }

  // ---------------------------------------------------------------- practice (camera)

  function goPractice() {
    $("practiceTitle").textContent = current.name;
    $("practiceSetup").textContent = current.setup;
    $("repTarget").textContent = current.targetReps;
    $("sideSelect").value = current.defaultSide || "auto";
    $("practiceSummary").hidden = true;
    resetHud();
    setupRange(current);
    showView("practice");
  }

  function resetHud() {
    $("repCount").textContent = "0";
    $("partialCount").textContent = "0";
    $("accuracy").textContent = "-";
    $("angleText").textContent = "-";
    $("needle").style.left = "0%";
    setFeedback("Press Start camera when you are ready.", "");
    $("stageNotice").textContent = "Camera is off";
    $("stageNotice").hidden = false;
    const c = $("overlay");
    c.getContext("2d").clearRect(0, 0, c.width, c.height);
    $("startBtn").disabled = false;
    $("stopBtn").disabled = true;
    $("painBtn").disabled = true;
  }

  // Draw the start and target zones on a 0-180 degree bar.
  function setupRange(ex) {
    const pct = (d) => (d / 180) * 100 + "%";
    const startR = ex.startsLow ? [0, ex.low] : [ex.high, 180];
    const targetR = ex.startsLow ? [ex.high, 180] : [0, ex.low];
    const place = (el, r) => {
      el.style.left = pct(r[0]);
      el.style.width = pct(r[1] - r[0]);
    };
    place($("zoneStart"), startR);
    place($("zoneTarget"), targetR);
  }

  function setFeedback(text, tone) {
    const el = $("feedback");
    el.textContent = text;
    el.className = "feedback" + (tone ? " " + tone : "");
  }

  function speak(text) {
    if (!$("voiceToggle").checked || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }

  function ensureConsent() {
    return new Promise((resolve) => {
      if (sessionStorage.getItem("rehabcam_consent")) return resolve(true);
      const dlg = $("safetyDialog");
      dlg.returnValue = "";
      dlg.addEventListener(
        "close",
        () => {
          const ok = dlg.returnValue === "agree";
          if (ok) sessionStorage.setItem("rehabcam_consent", "1");
          resolve(ok);
        },
        { once: true }
      );
      dlg.showModal();
    });
  }

  // Load MoveNet from the model files shipped in /models (works offline and does not depend
  // on tfhub.dev or Kaggle). If those files are missing, fall back to the online model.
  async function createDetector() {
    const base = { modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING };
    const localUrl = new URL("models/movenet-lightning/model.json", window.location.href).href;
    try {
      return await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, { ...base, modelUrl: localUrl });
    } catch (err) {
      console.warn("Local model failed, trying the online model:", err);
      return await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, base);
    }
  }

  async function startPractice() {
    if (!(await ensureConsent())) return;
    $("startBtn").disabled = true;
    $("practiceSummary").hidden = true;
    $("stageNotice").hidden = false;
    $("stageNotice").textContent = "Loading the pose model. This can take a few seconds...";

    try {
      if (!practice.detector) {
        try {
          await tf.setBackend("webgl");
        } catch (e) {
          await tf.setBackend("cpu");
        }
        await tf.ready();
        practice.detector = await createDetector();
      }

      practice.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
        audio: false,
      });
      const video = $("video");
      video.srcObject = practice.stream;
      await video.play();

      const canvas = $("overlay");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      practice.counter = new RepCounter(current);
      practice.smoother = new Smoother(cfg.SMOOTHING_FRAMES);
      practice.side = null;
      practice.holdUntil = 0;
      practice.running = true;

      $("stageNotice").hidden = true;
      $("stopBtn").disabled = false;
      $("painBtn").disabled = false;
      setFeedback("Get into the starting position.", "");
      loop();
    } catch (err) {
      console.error(err);
      const denied = err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
      $("stageNotice").textContent = denied
        ? "Camera access was blocked. Allow the camera in your browser's address bar, then try again."
        : /fetch/i.test((err && err.message) || "")
        ? "Could not load the pose model. Make sure the models folder is uploaded with the site, then reload the page (Ctrl+F5)."
        : "Could not start: " + (err && err.message ? err.message : "unknown error") + ". Check your camera and internet connection.";
      stopCamera(true);
    }
  }

  async function loop() {
    if (!practice.running) return;
    try {
      const poses = await practice.detector.estimatePoses($("video"));
      if (!practice.running) return;
      handleFrame(poses[0] ? poses[0].keypoints : []);
    } catch (err) {
      console.error(err);
    }
    practice.raf = requestAnimationFrame(loop);
  }

  function handleFrame(keypoints) {
    const choice = practice.side || $("sideSelect").value;
    const pick = pickSide(keypoints, current.joints, cfg.MIN_KEYPOINT_SCORE, choice);
    drawOverlay(keypoints, pick);

    if (!pick.ok) {
      practice.smoother.reset();
      if (performance.now() > practice.holdUntil) {
        setFeedback("I cannot see your " + current.joints.join(", ") + " clearly. Step back so your whole body is in view.", "warn");
      }
      return;
    }
    if (choice === "auto") practice.side = pick.side; // lock the side once it is found

    const angle = practice.smoother.push(calcAngle(pick.points[0], pick.points[1], pick.points[2]));
    const snap = practice.counter.update(angle);
    updateHud(angle, snap);
  }

  function updateHud(angle, snap) {
    $("repCount").textContent = snap.reps;
    $("partialCount").textContent = snap.partial;
    $("accuracy").textContent = snap.reps + snap.partial > 0 ? practice.counter.accuracy() + "%" : "-";
    $("angleText").textContent = Math.round(angle) + "\u00B0";
    $("needle").style.left = (Math.max(0, Math.min(180, angle)) / 180) * 100 + "%";

    const now = performance.now();
    if (snap.event === "rep" || snap.event === "partial") {
      setFeedback(snap.message, snap.tone);
      practice.holdUntil = now + 1200; // keep the message on screen briefly
      speak(snap.event === "rep" ? String(snap.reps) : "A little further");
    } else if (now > practice.holdUntil) {
      setFeedback(snap.message, snap.tone);
    }

    if (snap.reps >= current.targetReps) finishPractice("complete");
  }

  function drawOverlay(keypoints, pick) {
    const canvas = $("overlay");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "rgba(255,255,255,0.55)";
    keypoints.forEach((k) => {
      if ((k.score ?? 0) >= cfg.MIN_KEYPOINT_SCORE) {
        ctx.beginPath();
        ctx.arc(k.x, k.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    if (!pick.points) return;
    const inTarget = practice.counter && practice.counter.phase === "target";
    const color = inTarget ? "#1f9d6b" : "#2547d0";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#ffffff";
    ctx.beginPath();
    pick.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
    pick.points.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    });
  }

  function stopCamera(keepNotice) {
    practice.running = false;
    if (practice.raf) cancelAnimationFrame(practice.raf);
    practice.raf = null;
    if (practice.stream) practice.stream.getTracks().forEach((t) => t.stop());
    practice.stream = null;
    const video = $("video");
    if (video) video.srcObject = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    if ($("startBtn")) {
      $("startBtn").disabled = false;
      $("stopBtn").disabled = true;
      $("painBtn").disabled = true;
    }
    if (!keepNotice && $("stageNotice")) {
      $("stageNotice").textContent = "Camera is off";
      $("stageNotice").hidden = false;
    }
  }

  async function finishPractice(reason) {
    if (!practice.running) return;
    const snap = practice.counter.snapshot();
    const accuracy = practice.counter.accuracy();
    stopCamera();
    if (reason === "complete") speak("Set complete. Well done.");

    let savedNote = "";
    if (snap.reps > 0 || snap.partial > 0) {
      try {
        await db.saveSession({ exercise_id: current.id, reps_completed: snap.reps, accuracy_percent: accuracy });
        savedNote = "Saved to your progress.";
      } catch (err) {
        console.error(err);
        savedNote = "We could not save this session: " + err.message;
      }
    } else {
      savedNote = "No repetitions were recorded, so nothing was saved.";
    }

    const titles = { complete: "Set complete", stopped: "Session ended", pain: "Session stopped" };
    const notes = {
      complete: "Well done. Rest briefly before another set.",
      stopped: "Start again whenever you are ready.",
      pain: "Stopping was the right call. Rest, and do not continue if the pain stays or gets worse. Speak to a physiotherapist or doctor.",
    };
    const box = $("practiceSummary");
    box.className = "summary" + (reason === "pain" ? " pain" : "");
    box.innerHTML =
      "<h2>" + titles[reason] + "</h2><p>" + notes[reason] + "</p>" +
      '<div class="stats"><div><b>' + snap.reps + "</b>repetitions</div>" +
      "<div><b>" + snap.partial + "</b>incomplete attempts</div>" +
      "<div><b>" + (snap.reps + snap.partial > 0 ? accuracy + "%" : "-") + "</b>accuracy</div></div>" +
      '<p class="muted">' + esc(savedNote) + "</p>" +
      '<div class="actions">' +
      '<button class="btn primary" data-action="again">Do another set</button>' +
      '<button class="btn" data-action="quiz">Take the quiz</button>' +
      '<button class="btn" data-action="back-lesson">Back to lesson</button></div>';
    box.hidden = false;
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // ---------------------------------------------------------------- quiz

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function openQuiz() {
    quizState = current.quiz.map((q) => ({ q: q.q, why: q.why, answer: q.options[0], options: shuffle(q.options) }));
    $("quizTitle").textContent = "Quiz: " + current.name;
    $("quizResult").hidden = true;
    $("quizForm").hidden = false;
    $("quizForm").innerHTML =
      quizState
        .map(
          (item, qi) =>
            "<fieldset><legend>" + (qi + 1) + ". " + esc(item.q) + "</legend>" +
            item.options
              .map((opt, oi) => '<label><input type="radio" name="q' + qi + '" value="' + oi + '"> <span>' + esc(opt) + "</span></label>")
              .join("") +
            '<p class="why" hidden></p></fieldset>'
        )
        .join("") +
      '<p id="quizMsg" class="msg" role="alert"></p><button class="btn primary" type="submit">Check my answers</button>';
    showView("quiz");
  }

  async function submitQuiz(e) {
    e.preventDefault();
    const answers = quizState.map((_, qi) => {
      const picked = document.querySelector('input[name="q' + qi + '"]:checked');
      return picked ? Number(picked.value) : null;
    });
    if (answers.some((a) => a === null)) {
      $("quizMsg").textContent = "Answer every question before checking.";
      return;
    }

    let correct = 0;
    const fieldsets = $("quizForm").querySelectorAll("fieldset");
    quizState.forEach((item, qi) => {
      const labels = fieldsets[qi].querySelectorAll("label");
      labels.forEach((label, oi) => {
        label.querySelector("input").disabled = true;
        if (item.options[oi] === item.answer) label.classList.add("right");
        else if (oi === answers[qi]) label.classList.add("wrong");
      });
      const ok = item.options[answers[qi]] === item.answer;
      if (ok) correct++;
      const why = fieldsets[qi].querySelector(".why");
      why.textContent = (ok ? "Correct. " : "Not quite. ") + item.why;
      why.hidden = false;
    });

    const percent = Math.round((correct / quizState.length) * 100);
    const passed = correct / quizState.length >= cfg.PASS_MARK;
    $("quizForm").querySelector("button[type=submit]").hidden = true;
    $("quizMsg").textContent = "";

    let saveNote = "";
    try {
      await db.saveQuizResult({ module: current.id, score: percent });
      if (passed) {
        await db.setProgress(current.id, { unlocked: true, completed: true });
        progress[current.id] = { unlocked: true, completed: true };
        const idx = EX.findIndex((x) => x.id === current.id);
        if (EX[idx + 1]) {
          await db.setProgress(EX[idx + 1].id, { unlocked: true });
          progress[EX[idx + 1].id] = { ...(progress[EX[idx + 1].id] || {}), unlocked: true };
        }
      }
    } catch (err) {
      console.error(err);
      saveNote = " We could not save your result: " + err.message;
    }

    const idx = EX.findIndex((x) => x.id === current.id);
    const next = EX[idx + 1];
    const box = $("quizResult");
    box.innerHTML =
      '<div class="result-box ' + (passed ? "pass" : "fail") + '"><h2>' + correct + " of " + quizState.length + " correct (" + percent + "%)</h2><p>" +
      (passed
        ? "You passed this module." + (next ? " The next module is now unlocked." : " You have completed every module.")
        : "You need at least " + Math.round(cfg.PASS_MARK * 100) + "% to pass. Read the lesson again and try once more.") +
      esc(saveNote) + "</p></div>" +
      '<div class="actions">' +
      (passed ? "" : '<button class="btn primary" data-action="quiz">Try again</button>') +
      '<button class="btn' + (passed ? " primary" : "") + '" data-action="back-modules">Back to modules</button></div>';
    box.hidden = false;
  }

  // ---------------------------------------------------------------- progress page

  async function renderProgress() {
    showView("progress");
    const body = $("progressBody");
    body.innerHTML = '<p class="muted">Loading...</p>';
    let sessions = [];
    let quizzes = [];
    try {
      [sessions, quizzes] = await Promise.all([db.getSessions(), db.getQuizResults()]);
      progress = await db.getProgress();
    } catch (err) {
      body.innerHTML = '<p class="msg">Could not load your progress: ' + esc(err.message) + "</p>";
      return;
    }

    const totalReps = sessions.reduce((s, r) => s + r.reps_completed, 0);
    const accs = sessions.filter((r) => r.accuracy_percent != null);
    const avgAcc = accs.length ? Math.round(accs.reduce((s, r) => s + r.accuracy_percent, 0) / accs.length) : null;
    const done = EX.filter((e) => progress[e.id] && progress[e.id].completed).length;
    const allDone = done === EX.length;

    body.innerHTML =
      (allDone
        ? '<div class="done-banner"><h2>All modules completed</h2><p>Well done, ' + esc(user.name) + '. You finished every ReHabCam module.</p>' +
          '<button class="btn primary" onclick="window.print()">Print summary</button></div>'
        : "") +
      '<div class="stats"><div><b>' + sessions.length + "</b>sessions</div>" +
      "<div><b>" + totalReps + "</b>total repetitions</div>" +
      "<div><b>" + (avgAcc === null ? "-" : avgAcc + "%") + "</b>average accuracy</div>" +
      "<div><b>" + done + " of " + EX.length + "</b>modules completed</div></div>" +
      "<h2>Session history</h2>" +
      (sessions.length
        ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Exercise</th><th>Reps</th><th>Accuracy</th></tr></thead><tbody>' +
          sessions
            .map((r) => "<tr><td>" + fmtDate(r.date) + "</td><td>" + esc(nameOf(r.exercise_id)) + "</td><td>" + r.reps_completed + "</td><td>" + (r.accuracy_percent ?? "-") + "%</td></tr>")
            .join("") +
          "</tbody></table></div>"
        : '<p class="muted">No sessions yet. Open a module in Learn and practise with the camera.</p>') +
      "<h2>Quiz results</h2>" +
      (quizzes.length
        ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Module</th><th>Score</th></tr></thead><tbody>' +
          quizzes.map((r) => "<tr><td>" + fmtDate(r.date) + "</td><td>" + esc(nameOf(r.module)) + "</td><td>" + r.score + "%</td></tr>").join("") +
          "</tbody></table></div>"
        : '<p class="muted">No quizzes taken yet.</p>');
  }

  // ---------------------------------------------------------------- events

  function bindEvents() {
    $("authForm").addEventListener("submit", handleAuthSubmit);
    $("authToggle").addEventListener("click", () => setAuthMode(authMode === "login" ? "signup" : "login"));
    $("guestBtn").addEventListener("click", handleGuest);
    $("logoutBtn").addEventListener("click", handleLogout);

    $("nav").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-view]");
      if (!b) return;
      if (b.dataset.view === "progress") renderProgress();
      else {
        renderModules();
        showView("learn");
      }
    });

    $("startBtn").addEventListener("click", startPractice);
    $("stopBtn").addEventListener("click", () => finishPractice("stopped"));
    $("painBtn").addEventListener("click", () => finishPractice("pain"));
    $("sideSelect").addEventListener("change", () => (practice.side = null));
    $("quizForm").addEventListener("submit", submitQuiz);

    document.addEventListener("click", (e) => {
      const open = e.target.closest("[data-open]");
      if (open) return openLesson(open.dataset.open);

      const act = e.target.closest("[data-action]");
      if (!act) return;
      switch (act.dataset.action) {
        case "back-modules":
          renderModules();
          showView("learn");
          break;
        case "back-lesson":
          openLesson(current.id);
          break;
        case "practice":
          goPractice();
          break;
        case "again":
          goPractice();
          break;
        case "quiz":
          openQuiz();
          break;
      }
    });

    window.addEventListener("pagehide", () => stopCamera());
  }

  bindEvents();
  boot();
})();
