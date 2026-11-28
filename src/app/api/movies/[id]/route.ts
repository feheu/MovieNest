import { NextResponse } from "next/server";
import { getMovieDetails } from "@/lib/tmdb";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const movie = await getMovieDetails(Number(id));

    return NextResponse.json(movie);
  } catch (error) {
    console.error("Failed to fetch movie details:", error);

    return NextResponse.json(
      { message: "Failed to fetch movie details" },
      { status: 500 }
    );
  }
}