import { NextRequest, NextResponse } from "next/server";
import { getSpotReviews, addOrUpdateReview } from "@/lib/reviews-service";
import { getCurrentUser } from "@/lib/auth";
import { z } from "zod";

const reviewSchema = z.object({
  rating: z.number().min(1).max(5),
  comment: z.string().max(1000).optional(),
  images: z.array(z.string()).optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const data = await getSpotReviews(id);
    return NextResponse.json(data);
  } catch (error: any) {
    console.error("Error fetching reviews:", error);
    return NextResponse.json({ error: "Failed to fetch reviews" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required to review spots" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid review" }, { status: 400 });
    }

    const result = await addOrUpdateReview({
      spotId: id,
      userId: user.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      images: parsed.data.images,
    });

    return NextResponse.json({
      success: true,
      message: result.isNew ? "Review added! +3 Contributor Points earned." : "Review updated!",
      result,
    });
  } catch (error: any) {
    console.error("Error adding review:", error);
    return NextResponse.json({ error: "Failed to save review" }, { status: 500 });
  }
}
