import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { searchMovies } from "@/lib/tmdb";

export async function GET(request: NextRequest) {
  await connection();

  try {
    const query = request.nextUrl.searchParams.get("query");

    if (!query || !query.trim()) {
      return NextResponse.json({ results: [] });
    }

    const movies = await searchMovies(query);

    return NextResponse.json(movies);
  } catch (error) {
    console.error("Movie search error:", error);

    return NextResponse.json(
      { error: "Failed to search movies" },
      { status: 500 }
    );
  }
}