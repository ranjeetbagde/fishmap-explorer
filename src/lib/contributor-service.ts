import { query } from "./db";

export type ContributionActionType =
  | "spot_submitted"
  | "spot_approved"
  | "photo_approved"
  | "species_contribution"
  | "verified_correction"
  | "review_added"
  | "penalty";

export const POINT_VALUES: Record<ContributionActionType, number> = {
  spot_submitted: 2,
  spot_approved: 25,
  photo_approved: 5,
  species_contribution: 10,
  verified_correction: 10,
  review_added: 3,
  penalty: -15,
};

import { BADGE_TIERS, calculateBadge } from "./badge-constants";
export { BADGE_TIERS, calculateBadge };

export async function awardContributionPoints(params: {
  userId: string;
  actionType: ContributionActionType;
  customPoints?: number;
  entityType?: string;
  entityId?: string;
  description: string;
}): Promise<{ newScore: number; newBadge: string }> {
  const points = params.customPoints !== undefined ? params.customPoints : POINT_VALUES[params.actionType];
  const contributionId = `contrib_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  // Record contribution log
  await query(
    `INSERT INTO user_contributions (id, user_id, action_type, points, entity_type, entity_id, description, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
    [
      contributionId,
      params.userId,
      params.actionType,
      points,
      params.entityType || null,
      params.entityId || null,
      params.description,
    ]
  );

  // Update user score
  const userRes = await query("SELECT score FROM users WHERE id = $1", [params.userId]);
  if (userRes.rows.length === 0) {
    throw new Error(`User not found: ${params.userId}`);
  }

  const currentScore = userRes.rows[0].score || 0;
  const newScore = Math.max(0, currentScore + points);
  const newBadge = calculateBadge(newScore);

  await query(
    "UPDATE users SET score = $1, rank_badge = $2, updated_at = NOW() WHERE id = $3",
    [newScore, newBadge, params.userId]
  );

  return { newScore, newBadge };
}

export async function getUserStats(userId: string) {
  const userRes = await query(
    `SELECT id, username, full_name, avatar_url, score, rank_badge, role, location, bio, created_at
     FROM users WHERE id = $1`,
    [userId]
  );

  if (userRes.rows.length === 0) return null;
  const user = userRes.rows[0];

  // Approved spots count
  const approvedSpotsRes = await query(
    "SELECT COUNT(*) as count FROM fishing_spots WHERE created_by = $1 AND status = 'approved'",
    [userId]
  );
  const approvedSpotsCount = parseInt(approvedSpotsRes.rows[0]?.count || "0", 10);

  // Total spots submitted
  const totalSpotsRes = await query(
    "SELECT COUNT(*) as count FROM fishing_spots WHERE created_by = $1",
    [userId]
  );
  const totalSpotsCount = parseInt(totalSpotsRes.rows[0]?.count || "0", 10);

  // Species contributions
  const speciesContribRes = await query(
    "SELECT COUNT(DISTINCT species_id) as count FROM spot_species WHERE created_by = $1",
    [userId]
  );
  const speciesCount = parseInt(speciesContribRes.rows[0]?.count || "0", 10);

  // Reviews count
  const reviewsRes = await query(
    "SELECT COUNT(*) as count FROM reviews WHERE user_id = $1 AND status = 'approved'",
    [userId]
  );
  const reviewsCount = parseInt(reviewsRes.rows[0]?.count || "0", 10);

  // Recent contributions
  const recentContribsRes = await query(
    `SELECT id, action_type, points, entity_type, entity_id, description, created_at
     FROM user_contributions
     WHERE user_id = $1
     ORDER BY created_at DESC LIMIT 10`,
    [userId]
  );

  return {
    ...user,
    approvedSpotsCount,
    totalSpotsCount,
    speciesCount,
    reviewsCount,
    recentContributions: recentContribsRes.rows,
  };
}
