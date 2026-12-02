// Data layer. The app talks to ONE interface (window.SupabaseDB or window.LocalDB),
// so the rest of the code does not care where the data is stored.
//
//   SupabaseDB : accounts + cloud database (needs keys in config.js)
//   LocalDB    : Guest mode, data kept in this browser's localStorage

(function () {
  // ---------- Supabase (cloud) ----------
  const SupabaseDB = {
    mode: "cloud",
    client: null,

    async init(cfg) {
      this.client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    },

    async getUser() {
      const { data } = await this.client.auth.getSession();
      const u = data.session && data.session.user;
      if (!u) return null;
      return { id: u.id, email: u.email, name: (u.user_metadata && u.user_metadata.name) || u.email };
    },

    async signUp(email, password, name, ageGroup) {
      const { data, error } = await this.client.auth.signUp({
        email,
        password,
        options: { data: { name, age_group: ageGroup } },
      });
      if (error) throw error;
      // If "Confirm email" is on in Supabase, there is no session until the user confirms.
      if (!data.session) throw new Error("Account created. Check your email to confirm it, then log in.");
    },

    async signIn(email, password) {
      const { error } = await this.client.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },

    async signOut() {
      await this.client.auth.signOut();
    },

    async saveSession(rec) {
      const user = await this.getUser();
      const { error } = await this.client.from("sessions").insert({
        user_id: user.id,
        exercise_id: rec.exercise_id,
        reps_completed: rec.reps_completed,
        accuracy_percent: rec.accuracy_percent,
      });
      if (error) throw error;
    },

    async saveQuizResult(rec) {
      const user = await this.getUser();
      const { error } = await this.client.from("quiz_results").insert({
        user_id: user.id,
        module: rec.module,
        score: rec.score,
      });
      if (error) throw error;
    },

    async getSessions() {
      const { data, error } = await this.client
        .from("sessions")
        .select("exercise_id, reps_completed, accuracy_percent, date")
        .order("date", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },

    async getQuizResults() {
      const { data, error } = await this.client
        .from("quiz_results")
        .select("module, score, date")
        .order("date", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },

    async getProgress() {
      const { data, error } = await this.client.from("progress").select("exercise_id, unlocked, completed");
      if (error) throw error;
      const map = {};
      data.forEach((row) => (map[row.exercise_id] = { unlocked: row.unlocked, completed: row.completed }));
      return map;
    },

    async setProgress(exerciseId, values) {
      const user = await this.getUser();
      const { error } = await this.client
        .from("progress")
        .upsert({ user_id: user.id, exercise_id: exerciseId, ...values }, { onConflict: "user_id,exercise_id" });
      if (error) throw error;
    },
  };

  // ---------- Guest mode (localStorage) ----------
  const KEY = "rehabcam_guest_data";
  const load = () => JSON.parse(localStorage.getItem(KEY) || '{"sessions":[],"quizzes":[],"progress":{}}');
  const save = (data) => localStorage.setItem(KEY, JSON.stringify(data));

  const LocalDB = {
    mode: "guest",
    async init() {},
    async getUser() {
      return null; // guests have no saved login; loginGuest() is called instead
    },
    async loginGuest() {
      return { id: "guest", name: "Guest" };
    },
    async signOut() {},

    async saveSession(rec) {
      const data = load();
      data.sessions.unshift({ ...rec, date: new Date().toISOString() });
      save(data);
    },
    async saveQuizResult(rec) {
      const data = load();
      data.quizzes.unshift({ ...rec, date: new Date().toISOString() });
      save(data);
    },
    async getSessions() {
      return load().sessions.slice(0, 50);
    },
    async getQuizResults() {
      return load().quizzes.slice(0, 50);
    },
    async getProgress() {
      return load().progress;
    },
    async setProgress(exerciseId, values) {
      const data = load();
      data.progress[exerciseId] = { ...(data.progress[exerciseId] || {}), ...values };
      save(data);
    },
  };

  window.SupabaseDB = SupabaseDB;
  window.LocalDB = LocalDB;
})();
