import {
  getMoviePoster,
  getMovieBackdrop,
} from "@/lib/movie-images";

describe("getMoviePoster", () => {
  test("returns the poster URL when a path is provided", () => {
    expect(getMoviePoster("/abc123.jpg")).toBe(
      "https://image.tmdb.org/t/p/w500/abc123.jpg"
    );
  });

  test("returns the placeholder when path is null", () => {
    expect(getMoviePoster(null)).toBe("/placeholder-movie.png");
  });
});

describe("getMovieBackdrop", () => {
  test("returns the backdrop URL when a path is provided", () => {
    expect(getMovieBackdrop("/xyz456.jpg")).toBe(
      "https://image.tmdb.org/t/p/original/xyz456.jpg"
    );
  });

  test("returns the placeholder when path is null", () => {
    expect(getMovieBackdrop(null)).toBe("/placeholder-movie.png");
  });
});