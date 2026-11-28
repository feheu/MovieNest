export function getMoviePoster(path: string | null): string {
  if (!path) return "/placeholder-movie.png";

  return `https://image.tmdb.org/t/p/w500${path}`;
}

export function getMovieBackdrop(path: string | null): string {
  if (!path) return "/placeholder-movie.png";

  return `https://image.tmdb.org/t/p/original${path}`;
}