const pyramid = () => [10, 8, 6, 4, 2].map((reps) => ({ min: reps, max: reps }));
const repeated = (sets, min, max = min) => Array.from({ length: sets }, () => ({ min, max }));

const LIMITLESS_SPLIT = {
  id: "limitless-split",
  title: "The Limitless Split",
  subtitle: "6-day Greek God workout plan",
  tagline: "Train every muscle twice a week. Break limits. Build strength.",
  credit: "By Coach J, MBA | ISSA Certified Trainer",
  availability: "Free for now",
  days: [
    {
      number: 1,
      title: "Push",
      focus: "Chest + Shoulders + Triceps",
      exercises: [
        { name: "Flat Barbell Bench Press", targets: pyramid() },
        { name: "Incline Dumbbell Press", targets: pyramid() },
        { name: "Overhead Press (Barbell)", targets: pyramid() },
        { name: "Dumbbell Lateral Raises", targets: repeated(4, 12, 15) },
        { name: "Weighted Dips", targets: repeated(3, 8, 10), note: "Weighted if possible." },
        { name: "Rope Pushdowns", targets: repeated(3, 12, 15) },
      ],
    },
    {
      number: 2,
      title: "Pull",
      focus: "Back + Biceps",
      exercises: [
        { name: "Deadlift", targets: pyramid() },
        { name: "Pull-Ups", targets: repeated(4, 8, 12), note: "Weighted if possible." },
        { name: "Barbell Row", targets: pyramid() },
        { name: "Seated Cable Row", targets: repeated(3, 10, 12) },
        { name: "Barbell Curl", targets: pyramid() },
        { name: "Incline Dumbbell Curl", targets: repeated(3, 12) },
      ],
    },
    {
      number: 3,
      title: "Legs",
      focus: "Quads Focus",
      exercises: [
        { name: "Squat", targets: pyramid() },
        { name: "Leg Press", targets: repeated(4, 10, 12) },
        { name: "Leg Extension", targets: repeated(4, 12), note: "Slow squeeze at the top." },
        { name: "Adductor Machine", targets: repeated(3, 15) },
        { name: "Standing Calf Raise", targets: repeated(5, 15, 20) },
      ],
    },
    {
      number: 4,
      title: "Push",
      focus: "Chest Priority + Shoulders/Triceps",
      exercises: [
        { name: "Incline Barbell Press", targets: pyramid() },
        { name: "Flat Dumbbell Press", targets: pyramid() },
        { name: "Dumbbell Pullover", targets: repeated(3, 12) },
        { name: "Arnold Press", targets: repeated(3, 10, 12) },
        { name: "Skullcrushers", targets: pyramid() },
        { name: "Pec Deck / Cable Fly", targets: repeated(4, 12, 15) },
      ],
    },
    {
      number: 5,
      title: "Pull",
      focus: "Back + Biceps",
      exercises: [
        { name: "Barbell Row", targets: pyramid() },
        { name: "Lat Pulldown (Wide Grip)", targets: repeated(3, 10, 12) },
        { name: "Dumbbell Row (each side)", targets: repeated(3, 10) },
        { name: "Face Pulls", targets: repeated(3, 15) },
        { name: "Hammer Curl", targets: repeated(3, 12) },
        { name: "Preacher Curl", targets: repeated(3, 12) },
      ],
    },
    {
      number: 6,
      title: "Legs",
      focus: "Hamstrings & Glutes Focus",
      exercises: [
        { name: "Romanian Deadlift", targets: pyramid() },
        { name: "Front Squat", targets: pyramid() },
        { name: "Hamstring Curl Machine", targets: repeated(4, 12) },
        { name: "Walking Lunges", targets: repeated(3, 20), note: "20 steps, as written in the supplied plan." },
        { name: "Seated Calf Raise", targets: repeated(5, 20) },
      ],
    },
  ],
  restDay: { number: 7, title: "Rest", focus: "Rest and recovery" },
};

function formatPrescription(targets) {
  if (!Array.isArray(targets) || targets.length === 0) return "";
  const first = targets[0];
  const sameTarget = targets.every((target) => target.min === first.min && target.max === first.max);
  const reps = first.min === first.max ? String(first.min) : `${first.min}–${first.max}`;
  if (sameTarget) return `${targets.length} × ${reps}`;
  return `${targets.length} sets · ${targets.map(({ min, max }) => min === max ? String(min) : `${min}–${max}`).join(" / ")}`;
}

function routineForProgramDay(dayNumber) {
  const day = LIMITLESS_SPLIT.days.find((item) => item.number === dayNumber);
  if (!day) return null;
  return {
    id: `${LIMITLESS_SPLIT.id}-day-${day.number}`,
    name: `Day ${day.number} · ${day.title} (${day.focus})`,
    exercises: day.exercises.map((exercise) => exercise.name),
    prescriptions: day.exercises.map((exercise) => ({
      exercise: exercise.name,
      targets: exercise.targets.map((target) => ({ ...target })),
      note: exercise.note,
    })),
  };
}

module.exports = { LIMITLESS_SPLIT, formatPrescription, routineForProgramDay };
