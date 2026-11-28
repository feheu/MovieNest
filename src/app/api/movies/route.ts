
import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getPopularMovies } from "@/lib/tmdb";

export async function GET(request: Request) {
  await connection();

  try {
    const page = Number(new URL(request.url).searchParams.get("page")) || 1;

    const movies = await getPopularMovies(Math.max(1, page));

    return NextResponse.json(movies);
  } catch (error) {
    console.error("Failed to fetch movies:", error);

    return NextResponse.json(
      { message: "Failed to fetch movies from TMDB" },
      { status: 500 }
    );
  }
}
