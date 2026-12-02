// ReHabCam settings.
//
// To turn on user accounts and cloud storage, paste your Supabase values here
// (Supabase dashboard > Project Settings > API). The anon key is meant to be
// public: Row Level Security in supabase_schema.sql protects each user's data.
//
// Leave the placeholders as they are to run in Guest mode, where progress is
// saved in this browser only.
window.REHABCAM_CONFIG = {
  SUPABASE_URL: "https://ioecklhskdvpipgmffyy.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_7aHCGqdLZevk73JpWsxDYg_vh2lWBSe",

  PASS_MARK: 0.6,            // share of quiz questions to answer correctly to pass (0.6 = 60%)
  SMOOTHING_FRAMES: 5,       // average the angle over this many frames to reduce jitter
  MIN_KEYPOINT_SCORE: 0.3,   // ignore body points the model is less confident about
};
