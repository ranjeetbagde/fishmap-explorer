import { query } from "./db";
import { awardContributionPoints } from "./contributor-service";

export interface ReviewRecord {
  id: string;
  spot_id: string;
  user_id: string;
  rating: number;
  comment?: string;
  images?: string[];
  status: "approved" | "reported" | "hidden";
  created_at: string;
  updated_at: string;
  user_name?: string;
  user_username?: string;
  user_avatar?: string;
  user_badge?: string;
}

export async function getSpotReviews(spotId: string) {
  const reviewsRes = await query<ReviewRecord>(
    `SELECT 
      r.*,
      u.full_name as user_name,
      u.username as user_username,
      u.avatar_url as user_avatar,
      u.rank_badge as user_badge
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     WHERE r.spot_id = $1 AND r.status != 'hidden'
     ORDER BY r.created_at DESC`,
    [spotId]
  );

  // Calculate breakdown
  const statsRes = await query(
    `SELECT 
      COUNT(*) as total_count,
      COALESCE(AVG(rating), 0)::numeric(2,1) as avg_rating,
      COUNT(CASE WHEN rating = 5 THEN 1 END) as star_5,
      COUNT(CASE WHEN rating = 4 THEN 1 END) as star_4,
      COUNT(CASE WHEN rating = 3 THEN 1 END) as star_3,
      COUNT(CASE WHEN rating = 2 THEN 1 END) as star_2,
      COUNT(CASE WHEN rating = 1 THEN 1 END) as star_1
     FROM reviews
     WHERE spot_id = $1 AND status != 'hidden'`,
    [spotId]
  );

  const stats = statsRes.rows[0] || {
    total_count: 0,
    avg_rating: 0,
    star_5: 0,
    star_4: 0,
    star_3: 0,
    star_2: 0,
    star_1: 0,
  };

  return {
    reviews: reviewsRes.rows,
    stats: {
      totalCount: parseInt(stats.total_count, 10),
      avgRating: parseFloat(stats.avg_rating),
      breakdown: {
        5: parseInt(stats.star_5, 10),
        4: parseInt(stats.star_4, 10),
        3: parseInt(stats.star_3, 10),
        2: parseInt(stats.star_2, 10),
        1: parseInt(stats.star_1, 10),
      },
    },
  };
}

export async function addOrUpdateReview(data: {
  spotId: string;
  userId: string;
  rating: number;
  comment?: string;
  images?: string[];
}) {
  const existing = await query("SELECT id FROM reviews WHERE spot_id = $1 AND user_id = $2", [
    data.spotId,
    data.userId,
  ]);

  if (existing.rows.length > 0) {
    const reviewId = existing.rows[0].id;
    await query(
      `UPDATE reviews SET rating = $1, comment = $2, images = $3, updated_at = NOW() WHERE id = $4`,
      [data.rating, data.comment || null, data.images || [], reviewId]
    );
    return { id: reviewId, isNew: false };
  } else {
    const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await query(
      `INSERT INTO reviews (id, spot_id, user_id, rating, comment, images, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'approved', NOW(), NOW())`,
      [reviewId, data.spotId, data.userId, data.rating, data.comment || null, data.images || []]
    );

    // Award +3 points for adding a review
    await awardContributionPoints({
      userId: data.userId,
      actionType: "review_added",
      entityType: "review",
      entityId: reviewId,
      description: `Added a fishing spot review`,
    });

    return { id: reviewId, isNew: true };
  }
}

export async function reportReview(reviewId: string, reportedBy?: string, reason?: string) {
  const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await query(
    `INSERT INTO reports (id, target_type, target_id, reported_by, reason_type, description, status, created_at)
     VALUES ($1, 'review', $2, $3, 'inappropriate', $4, 'pending', NOW())`,
    [reportId, reviewId, reportedBy || null, reason || "Reported by user"]
  );
  await query("UPDATE reviews SET status = 'reported' WHERE id = $1", [reviewId]);
}
