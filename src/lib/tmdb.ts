
import { Movie, MovieDetails } from "@/types/movie";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

const headers = {
  Authorization: `Bearer ${process.env.TMDB_ACCESS_TOKEN}`,
  accept: "application/json",
};

async function tmdbFetch<T>(endpoint: string): Promise<T> {
  if (!process.env.TMDB_ACCESS_TOKEN) {
    throw new Error("TMDB_ACCESS_TOKEN is missing from .env.local");
  }

  const response = await fetch(`${TMDB_BASE_URL}${endpoint}`, {
    headers,
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    throw new Error(`TMDB API error: ${response.status}`);
  }

  return response.json();
}

export async function getPopularMovies(page: number = 1): Promise<Movie[]> {
  const data = await tmdbFetch<{ results: Movie[] }>(
    `/movie/popular?page=${page}`
  );

  return data.results;
}

export async function getTopRatedMovies(): Promise<Movie[]> {
  const data = await tmdbFetch<{ results: Movie[] }>("/movie/top_rated");

  return data.results;
}

export async function searchMovies(query: string): Promise<Movie[]> {
  if (!query.trim()) return [];

  const data = await tmdbFetch<{ results: Movie[] }>(
    `/search/movie?query=${encodeURIComponent(query)}`
  );

  return data.results;
}

export async function getMovieDetails(id: number): Promise<MovieDetails> {
  return tmdbFetch<MovieDetails>(`/movie/${id}`);
}

export function getMoviePoster(path: string | null): string {
  if (!path) return "/placeholder-movie.png";

  return `https://image.tmdb.org/t/p/w500${path}`;
}

export function getMovieBackdrop(path: string | null): string {
  if (!path) return "/placeholder-movie.png";

  return `https://image.tmdb.org/t/p/original${path}`;
}
