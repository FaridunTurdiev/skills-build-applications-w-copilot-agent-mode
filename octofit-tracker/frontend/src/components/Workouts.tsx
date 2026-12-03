import { CapabilityCard } from './CapabilityCard.js';

type WorkoutSuggestion = { title: string; reason: string };

export default function Workouts() {
  return (
    <CapabilityCard<WorkoutSuggestion>
      title="Workout suggestions"
      description="Recommend workouts from activity patterns."
      endpoint={`/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`}
      responseKey="suggestions"
      emptyText="No workout suggestions yet."
      renderItem={(workout) => <><strong>{workout.title}</strong><p className="mb-0">{workout.reason}</p></>}
    />
  );
}
