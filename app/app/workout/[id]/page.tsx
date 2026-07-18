import { WorkoutPlayer } from "@/components/client/workout-player";

export default async function WorkoutPlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkoutPlayer workoutId={id} />;
}
