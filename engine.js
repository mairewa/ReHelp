// Pure movement logic: joint angles, smoothing and repetition counting.
// No camera or page code in here, so it is easy to test.

/** Angle in degrees (0-180) at point b, formed by points a-b-c. Each point is {x, y}. */
function calcAngle(a, b, c) {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const mag = Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y);
  if (mag === 0) return null;
  const cos = Math.max(-1, Math.min(1, (ab.x * cb.x + ab.y * cb.y) / mag));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * Pick the body side to track.
 * keypoints: MoveNet keypoints [{name, x, y, score}]
 * joints:    e.g. ["hip", "knee", "ankle"]
 * side:      "left", "right" or "auto" (the side the model is most confident about)
 */
function pickSide(keypoints, joints, minScore, side) {
  const byName = {};
  keypoints.forEach((k) => (byName[k.name] = k));

  const evaluate = (s) => {
    const pts = joints.map((j) => byName[s + "_" + j]);
    if (pts.some((p) => !p)) return { side: s, points: null, score: 0 };
    return { side: s, points: pts, score: Math.min(...pts.map((p) => p.score ?? 0)) };
  };

  const candidates = side === "left" || side === "right" ? [evaluate(side)] : [evaluate("left"), evaluate("right")];
  const best = candidates.reduce((a, b) => (b.score > a.score ? b : a));
  return { side: best.side, points: best.points, score: best.score, ok: !!best.points && best.score >= minScore };
}

/** Moving average, so one noisy frame does not jump the angle. */
class Smoother {
  constructor(size) {
    this.size = size;
    this.buffer = [];
  }
  push(value) {
    if (value == null) return null;
    this.buffer.push(value);
    if (this.buffer.length > this.size) this.buffer.shift();
    return this.buffer.reduce((sum, v) => sum + v, 0) / this.buffer.length;
  }
  reset() {
    this.buffer = [];
  }
}

/**
 * Counts repetitions from a stream of angles using simple phases:
 *   waiting -> start -> moving -> target -> (back to start = 1 rep)
 * Leaving the start position and returning without reaching the target counts
 * as an "incomplete attempt" once at least 40% of the range was covered.
 */
class RepCounter {
  constructor(exercise) {
    this.ex = exercise;
    this.reset();
  }

  reset() {
    this.reps = 0;
    this.partial = 0;
    this.phase = "waiting";
    this.peak = 0;
    this.progress = 0;
    this.message = "Get into the starting position.";
    this.tone = "info";
  }

  say(message, tone) {
    this.message = message;
    this.tone = tone;
  }

  accuracy() {
    const attempts = this.reps + this.partial;
    return attempts === 0 ? 0 : Math.round((this.reps / attempts) * 100);
  }

  snapshot(event = null) {
    return {
      reps: this.reps,
      partial: this.partial,
      phase: this.phase,
      message: this.message,
      tone: this.tone,
      progress: this.progress,
      event,
    };
  }

  update(angle) {
    if (angle == null) return this.snapshot();
    const ex = this.ex;
    const span = ex.high - ex.low;
    const raw = ex.startsLow ? (angle - ex.low) / span : (ex.high - angle) / span;
    this.progress = Math.max(0, Math.min(1, raw));

    const atStart = ex.startsLow ? angle <= ex.low : angle >= ex.high;
    const atTarget = ex.startsLow ? angle >= ex.high : angle <= ex.low;
    let event = null;

    switch (this.phase) {
      case "waiting":
        if (atStart) {
          this.phase = "start";
          this.say("Ready. Begin the movement slowly.", "info");
        } else {
          this.say("Get into the starting position.", "info");
        }
        break;

      case "start":
        if (!atStart) {
          this.phase = "moving";
          this.peak = this.progress;
          this.say("Keep going.", "info");
        }
        break;

      case "moving":
        this.peak = Math.max(this.peak, this.progress);
        if (atTarget) {
          this.phase = "target";
          event = "target";
          this.say("Good. Now return slowly.", "good");
        } else if (atStart) {
          this.phase = "start";
          if (this.peak >= 0.4) {
            this.partial++;
            event = "partial";
            this.say("Go a little further next time.", "warn");
          } else {
            this.say("Ready. Begin the movement slowly.", "info");
          }
        } else {
          this.say(this.progress >= 0.6 ? "Almost there." : "Keep going.", "info");
        }
        break;

      case "target":
        if (atStart) {
          this.reps++;
          this.phase = "start";
          event = "rep";
          this.say("Good rep!", "good");
        } else if (!atTarget) {
          this.say("Return slowly to the start.", "info");
        }
        break;
    }
    return this.snapshot(event);
  }
}

if (typeof module !== "undefined") module.exports = { calcAngle, pickSide, Smoother, RepCounter };
