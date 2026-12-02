// Lesson content, tracking rules and quiz questions for every exercise.
//
// How the tracking rules work
//   joints:      the three body points that form the angle (the angle is measured at the middle one).
//   startsLow:   true  -> the exercise starts with a SMALL angle and the target is a LARGE angle.
//                false -> the exercise starts with a LARGE angle and the target is a SMALL angle.
//   low / high:  the two angle thresholds in degrees.
//                startsLow true : start when angle <= low,  target reached when angle >= high.
//                startsLow false: start when angle >= high, target reached when angle <= low.
//
// Have a physiotherapist review the angles and the wording before real use.
// Quiz: the FIRST option is always the correct one; the app shuffles them on screen.

window.EXERCISES = [
  {
    id: "knee_extension",
    name: "Seated knee extension",
    area: "Knee",
    joints: ["hip", "knee", "ankle"],
    startsLow: true,
    low: 105,
    high: 155,
    targetReps: 10,
    defaultSide: "auto",
    setup: "Sit sideways to the camera on a firm chair so your whole leg, from hip to foot, is in view.",
    purpose:
      "Strengthens the muscles at the front of the thigh and helps the knee straighten fully. It is commonly used for knee stiffness and during knee rehabilitation.",
    steps: [
      "Sit tall on a firm chair with your back supported and both feet flat on the floor.",
      "Slowly straighten one knee until your leg is almost level with the floor.",
      "Pause for one second at the top.",
      "Lower your foot back to the floor slowly and with control.",
      "Repeat, then switch legs.",
    ],
    mistakes: [
      "Swinging the leg up with momentum instead of controlling it.",
      "Leaning back to help lift the leg.",
      "Locking the knee hard at the top.",
      "Holding your breath.",
    ],
    safety:
      "Stop if you feel sharp pain in the knee. Mild muscle effort in the front of the thigh is normal.",
    video: "", // paste an embed link, e.g. https://www.youtube.com/embed/VIDEO_ID
    quiz: [
      {
        q: "Where should you feel the effort during a seated knee extension?",
        options: ["Front of the thigh", "Lower back", "Shoulders", "Only the calf"],
        why: "The exercise works the thigh muscles at the front of the leg.",
      },
      {
        q: "What should you do if you feel sharp pain in your knee?",
        options: [
          "Stop and rest, and get advice if it continues",
          "Push through it",
          "Move faster",
          "Add more repetitions",
        ],
        why: "Sharp pain is a warning sign. Stop and ask a physiotherapist or doctor if it continues.",
      },
      {
        q: "How should you lift and lower your leg?",
        options: [
          "Slowly and with control",
          "As fast as possible",
          "By swinging with momentum",
          "While holding your breath",
        ],
        why: "Slow, controlled movement protects the joint and works the muscle properly.",
      },
    ],
  },
  {
    id: "shoulder_raise",
    name: "Side arm raise",
    area: "Shoulder",
    joints: ["hip", "shoulder", "elbow"],
    startsLow: true,
    low: 30,
    high: 80,
    targetReps: 10,
    defaultSide: "right",
    setup:
      "Stand facing the camera with your arms by your sides and your upper body in view. Choose the arm you are exercising.",
    purpose:
      "Improves shoulder movement and strengthens the muscles that lift the arm out to the side. Often used for shoulder stiffness.",
    steps: [
      "Stand tall with your arms relaxed by your sides.",
      "Slowly raise one arm out to the side, up to shoulder height.",
      "Pause briefly.",
      "Lower the arm slowly back to your side.",
      "Repeat, then switch arms.",
    ],
    mistakes: [
      "Shrugging the shoulder up towards the ear.",
      "Raising the arm above shoulder height.",
      "Leaning the body sideways to lift the arm.",
      "Swinging or jerking the arm.",
    ],
    safety:
      "Stop if you feel sharp pain at the top of the shoulder or pinching when the arm is lifted.",
    video: "",
    quiz: [
      {
        q: "How high should you raise your arm in this exercise?",
        options: [
          "To shoulder height",
          "As high above your head as possible",
          "Only a few centimetres",
          "Behind your back",
        ],
        why: "Shoulder height is enough and avoids pinching in the joint.",
      },
      {
        q: "Which of these is a common mistake?",
        options: [
          "Shrugging the shoulder towards the ear",
          "Keeping the shoulders relaxed",
          "Breathing normally",
          "Standing tall",
        ],
        why: "Shrugging means the wrong muscles are doing the work.",
      },
      {
        q: "Which speed is best?",
        options: ["Slow and controlled", "Fast swings", "Jerky movements", "Bouncing at the top"],
        why: "Slow movement keeps the shoulder muscles working and the joint safe.",
      },
    ],
  },
  {
    id: "mini_squat",
    name: "Mini squat",
    area: "Knee and hip",
    joints: ["hip", "knee", "ankle"],
    startsLow: false,
    low: 125,
    high: 160,
    targetReps: 10,
    defaultSide: "auto",
    setup:
      "Stand sideways to the camera, about two metres away, so your whole body is in view. Hold a sturdy chair or counter for balance.",
    purpose:
      "Builds strength in the thighs and hips with a small, comfortable bend. Often used to rebuild leg strength after knee problems.",
    steps: [
      "Stand with your feet shoulder-width apart, holding a support if you need it.",
      "Bend your knees and push your hips back as if you are about to sit, but only a short way down.",
      "Keep your knees pointing the same way as your toes.",
      "Push through your whole foot to stand back up.",
      "Repeat.",
    ],
    mistakes: [
      "Letting the knees fall inwards.",
      "Lifting the heels off the floor.",
      "Dropping down quickly.",
      "Going lower than is comfortable.",
    ],
    safety: "Stop if you feel sharp knee pain, dizziness or loss of balance. Always keep a support nearby.",
    video: "",
    quiz: [
      {
        q: "Which way should your knees point during the squat?",
        options: [
          "The same way as your toes",
          "Inwards",
          "Far past your toes",
          "It does not matter",
        ],
        why: "Knees in line with the toes keep the joint stable.",
      },
      {
        q: "How deep should a mini squat be?",
        options: [
          "A short, comfortable bend",
          "As deep as possible",
          "Until the heels lift",
          "Dropping fast to the floor",
        ],
        why: "Mini means small. A short bend is enough to build strength safely.",
      },
      {
        q: "Where should your weight be during the squat?",
        options: [
          "Spread over the whole foot, heels down",
          "On the toes only",
          "On the outside edges of the feet",
          "On one leg only",
        ],
        why: "Heels down and weight over the whole foot gives the best balance.",
      },
    ],
  },
  {
    id: "elbow_flexion",
    name: "Elbow bend",
    area: "Elbow and arm",
    joints: ["shoulder", "elbow", "wrist"],
    startsLow: false,
    low: 60,
    high: 150,
    targetReps: 10,
    defaultSide: "right",
    setup:
      "Stand or sit facing the camera with your arm hanging straight. Choose the arm you are exercising.",
    purpose:
      "Keeps the elbow moving and strengthens the muscles at the front of the upper arm. Often used for elbow stiffness.",
    steps: [
      "Let your arm hang by your side, palm facing forward, elbow almost straight.",
      "Slowly bend your elbow and bring your hand towards your shoulder.",
      "Pause briefly at the top.",
      "Lower your hand slowly until the arm is straight again.",
      "Repeat, then switch arms.",
    ],
    mistakes: [
      "Swinging the upper arm or body to lift the hand.",
      "Raising the elbow forward.",
      "Snapping the elbow straight at the bottom.",
      "Holding your breath.",
    ],
    safety: "Stop if you feel sharp pain in the elbow, or tingling or numbness in the hand.",
    video: "",
    quiz: [
      {
        q: "Which part should stay still during an elbow bend?",
        options: ["Your upper arm and shoulder", "Your whole body", "Your neck", "Your hips"],
        why: "Only the forearm should move. A still upper arm means the arm muscles do the work.",
      },
      {
        q: "How far should you bend and straighten the elbow?",
        options: [
          "Through your comfortable range",
          "Forcing the elbow to lock hard",
          "Only halfway every time",
          "As far as the joint will go, even if it hurts",
        ],
        why: "Move through a comfortable range without forcing the joint.",
      },
      {
        q: "What should you do if the pain is sharp or getting worse?",
        options: [
          "Stop and seek advice",
          "Continue faster",
          "Ignore it",
          "Double the repetitions",
        ],
        why: "Increasing or sharp pain is a sign to stop and get professional advice.",
      },
    ],
  },
];
