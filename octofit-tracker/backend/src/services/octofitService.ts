import { Types } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

export async function listActivities() {
  return Activity.find().lean();
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

function isObjectId(input: unknown): input is string {
  return typeof input === 'string' && /^[0-9a-f]{24}$/i.test(input);
}

function requestError(message: string, status = 400) {
  return Object.assign(new Error(message), { status });
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw requestError('Activity body must be an object');

  const { userId, teamId, type, minutes } = input;
  if (!isObjectId(userId) || !isObjectId(teamId)) {
    throw requestError('Valid userId and teamId are required');
  }
  if (typeof type !== 'string' || type.trim().length === 0) {
    throw requestError('Activity type is required');
  }
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw requestError('Activity minutes must be a positive number');
  }

  const [user, team] = await Promise.all([
    User.exists({ _id: userId }),
    Team.exists({ _id: teamId }),
  ]);
  if (!user) throw requestError('User not found', 404);
  if (!team) throw requestError('Team not found', 404);

  return Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) throw requestError('Team body must be an object');

  const { name, mascot, members } = input;
  if (typeof name !== 'string' || name.trim().length === 0) {
    throw requestError('Team name is required');
  }
  if (typeof mascot !== 'string' || mascot.trim().length === 0) {
    throw requestError('Team mascot is required');
  }
  if (members !== undefined && (!Array.isArray(members) || !members.every(isObjectId))) {
    throw requestError('Team members must be an array of valid user IDs');
  }

  if (Array.isArray(members) && members.length > 0) {
    const uniqueMemberIds = new Set(members);
    const existingMembers = await User.countDocuments({ _id: { $in: [...uniqueMemberIds] } });
    if (existingMembers !== uniqueMemberIds.size) throw requestError('One or more team members were not found', 404);
  }

  return Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    ...(members === undefined ? {} : { members }),
  });
}

export async function getLeaderboard() {
  const [teams, totals] = await Promise.all([
    Team.find().select('_id name').lean(),
    Activity.aggregate<{ _id: Types.ObjectId; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const pointsByTeam = new Map<string, number>();
  for (const { _id, totalPoints } of totals) {
    pointsByTeam.set(_id.toString(), totalPoints);
  }

  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: pointsByTeam.get(team._id.toString()) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((team, index) => ({ ...team, rank: index + 1 }));
}

function workoutFocusForActivity(type: string) {
  switch (type.trim().toLowerCase()) {
    case 'run':
    case 'cycle':
      return 'endurance';
    case 'strength':
      return 'strength';
    case 'walk':
      return 'mobility';
    default:
      return type.trim();
  }
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw requestError('User not found', 404);

  const [recentActivity, workouts] = await Promise.all([
    Activity.findOne({ user: user._id }).sort({ occurredAt: -1, _id: -1 }).lean(),
    Workout.find().lean(),
  ]);
  const activityFocus = recentActivity ? workoutFocusForActivity(recentActivity.type) : undefined;
  const preferredFocus =
    activityFocus && workouts.some((workout) => workout.focus.toLowerCase() === activityFocus.toLowerCase())
      ? activityFocus
      : user.fitnessGoal;
  const matchingWorkouts = workouts.filter(
    (workout) => workout.focus.toLowerCase() === preferredFocus.toLowerCase(),
  );

  return matchingWorkouts.map((workout) => ({
    ...workout,
    reason: recentActivity
      ? `Matches your ${preferredFocus} focus based on your recent ${recentActivity.type} activity and ${user.fitnessGoal} goal.`
      : `Matches your ${preferredFocus} focus and ${user.fitnessGoal} fitness goal.`,
  }));
}

export { User };
