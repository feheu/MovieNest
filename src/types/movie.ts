export interface Movie {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  genre_ids?: number[];
}

export interface MovieDetails extends Movie {
  tagline: string;
  genres: {
    id: number;
    name: string;
  }[];
  runtime: number;
}

export interface MovieCollection {
  id: string;
  name: string;
  movies: Movie[];
  createdAt: Date;
  updatedAt: Date;
}