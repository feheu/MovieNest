describe("TMDB functions", () => {
  beforeEach(() => {
    process.env.TMDB_ACCESS_TOKEN = "test-token";

    Object.defineProperty(globalThis, "fetch", {
      value: jest.fn(),
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    process.env.TMDB_ACCESS_TOKEN = "test-token";
  });

  test("searchMovies returns an empty array for an empty query", async () => {
    const fetchMock = jest.fn();
    globalThis.fetch = fetchMock;

    const { searchMovies } = await import("@/lib/tmdb");

    const result = await searchMovies("   ");

    expect(result).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("searchMovies encodes the query and returns results", async () => {
    const mockMovies = [{ id: 1, title: "Spider-Man" }];

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: mockMovies }),
    } as unknown as Response);

    const { searchMovies } = await import("@/lib/tmdb");

    const result = await searchMovies("Spider Man");

    expect(result).toEqual(mockMovies);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "https://api.themoviedb.org/3/search/movie?query=Spider%20Man",
      expect.any(Object)
    );
  });

  test("getPopularMovies returns movies from the API", async () => {
    const mockMovies = [
      { id: 1, title: "Movie One" },
      { id: 2, title: "Movie Two" },
    ];

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: mockMovies }),
    } as unknown as Response);

    const { getPopularMovies } = await import("@/lib/tmdb");

    const result = await getPopularMovies();

    expect(result).toEqual(mockMovies);
  });

  test("getTopRatedMovies returns movies from the API", async () => {
    const mockMovies = [
      { id: 3, title: "Movie Three" },
      { id: 4, title: "Movie Four" },
    ];

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: mockMovies }),
    } as unknown as Response);

    const { getTopRatedMovies } = await import("@/lib/tmdb");

    const result = await getTopRatedMovies();

    expect(result).toEqual(mockMovies);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "https://api.themoviedb.org/3/movie/top_rated",
      expect.any(Object)
    );
  });

  test("getMovieDetails returns movie details when request succeeds", async () => {
    const mockMovie = {
      id: 123,
      title: "Batman",
      overview: "A superhero movie",
    };

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => mockMovie,
    } as unknown as Response);

    const { getMovieDetails } = await import("@/lib/tmdb");

    const result = await getMovieDetails(123);

    expect(result).toEqual(mockMovie);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "https://api.themoviedb.org/3/movie/123",
      expect.any(Object)
    );
  });

  test("getMovieDetails throws when the API request fails", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
    } as unknown as Response);

    const { getMovieDetails } = await import("@/lib/tmdb");

    await expect(getMovieDetails(999)).rejects.toThrow(
      "TMDB API error: 404"
    );
  });

  test("throws an error when TMDB API returns a server error", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
    } as unknown as Response);

    const { getPopularMovies } = await import("@/lib/tmdb");

    await expect(getPopularMovies()).rejects.toThrow(
      "TMDB API error: 500"
    );
  });

  test("throws an error when TMDB_ACCESS_TOKEN is missing", async () => {
    process.env.TMDB_ACCESS_TOKEN = "";

    const { getPopularMovies } = await import("@/lib/tmdb");

    await expect(getPopularMovies()).rejects.toThrow(
      "TMDB_ACCESS_TOKEN is missing from .env.local"
    );

    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test("getMoviePoster returns the poster URL when a path is provided", async () => {
    const { getMoviePoster } = await import("@/lib/tmdb");

    expect(getMoviePoster("/poster.jpg")).toBe(
      "https://image.tmdb.org/t/p/w500/poster.jpg"
    );
  });

  test("getMoviePoster returns the placeholder when path is null", async () => {
    const { getMoviePoster } = await import("@/lib/tmdb");

    expect(getMoviePoster(null)).toBe("/placeholder-movie.png");
  });

  test("getMovieBackdrop returns the backdrop URL when a path is provided", async () => {
    const { getMovieBackdrop } = await import("@/lib/tmdb");

    expect(getMovieBackdrop("/backdrop.jpg")).toBe(
      "https://image.tmdb.org/t/p/original/backdrop.jpg"
    );
  });

  test("getMovieBackdrop returns the placeholder when path is null", async () => {
    const { getMovieBackdrop } = await import("@/lib/tmdb");

    expect(getMovieBackdrop(null)).toBe("/placeholder-movie.png");
  });
});