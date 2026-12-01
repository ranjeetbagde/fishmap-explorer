import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { BADGE_TIERS } from "@/lib/contributor-service";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await params;

    const userRes = await query(
      `SELECT id, username, full_name, avatar_url, location, bio, score, rank_badge, status, created_at
       FROM users
       WHERE LOWER(username) = LOWER($1)`,
      [username.trim()]
    );

    if (userRes.rows.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const user = userRes.rows[0];

    // Fetch approved spots by this user
    const spotsRes = await query(
      `SELECT fs.id, fs.slug, fs.name, fs.water_body_type, fs.latitude, fs.longitude, fs.state, fs.district,
              fs.cover_image_url, fs.created_at,
              COALESCE(AVG(r.rating), 0) as avg_rating,
              COUNT(r.id) as reviews_count
       FROM fishing_spots fs
       LEFT JOIN reviews r ON r.spot_id = fs.id AND r.status = 'approved'
       WHERE fs.created_by = $1 AND fs.status = 'approved'
       GROUP BY fs.id
       ORDER BY fs.created_at DESC`,
      [user.id]
    );

    // Fetch reviews by this user
    const reviewsRes = await query(
      `SELECT r.id, r.spot_id, r.rating, r.comment, r.created_at, fs.name as spot_name, fs.slug as spot_slug
       FROM reviews r
       JOIN fishing_spots fs ON fs.id = r.spot_id
       WHERE r.user_id = $1 AND r.status = 'approved'
       ORDER BY r.created_at DESC LIMIT 20`,
      [user.id]
    );

    // Fetch recent contributions
    const contribsRes = await query(
      `SELECT id, action_type, points, description, created_at
       FROM user_contributions
       WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 20`,
      [user.id]
    );

    // Calculate badge progress
    const currentScore = user.score || 0;
    const nextTier = BADGE_TIERS.slice().reverse().find((t) => t.minScore > currentScore);

    return NextResponse.json({
      user,
      spots: spotsRes.rows,
      reviews: reviewsRes.rows,
      contributions: contribsRes.rows,
      stats: {
        approvedSpotsCount: spotsRes.rows.length,
        reviewsCount: reviewsRes.rows.length,
        totalContributions: contribsRes.rows.length,
        nextRank: nextTier ? nextTier.badge : "Max Rank",
        pointsToNextRank: nextTier ? nextTier.minScore - currentScore : 0,
      },
    });
  } catch (error: any) {
    console.error("User profile error:", error);
    return NextResponse.json({ error: "Failed to fetch user profile" }, { status: 500 });
  }
}
