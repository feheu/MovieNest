
 /**
 * @jest-environment node
 */

import { GET } from "@/app/api/movies/route";
import { getPopularMovies } from "@/lib/tmdb";

jest.mock("next/server", () => {
  const actual = jest.requireActual("next/server");

  return {
    ...actual,
    connection: jest.fn().mockResolvedValue(undefined),
  };
});

jest.mock("@/lib/tmdb", () => ({
  getPopularMovies: jest.fn(),
}));

const mockedGetPopularMovies = jest.mocked(getPopularMovies);

describe("GET /api/movies", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns popular movies when request succeeds", async () => {
    const mockMovies = [
      { id: 1, title: "Movie One" },
      { id: 2, title: "Movie Two" },
    ];

    mockedGetPopularMovies.mockResolvedValue(mockMovies as never);

    const response = await GET(new Request("http://localhost/api/movies"));
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual(mockMovies);
  });

  test("calls getPopularMovies", async () => {
    mockedGetPopularMovies.mockResolvedValue([] as never);

    await GET(new Request("http://localhost/api/movies"));

    expect(mockedGetPopularMovies).toHaveBeenCalledTimes(1);
  });

  test("returns 500 when fetching popular movies fails", async () => {
    mockedGetPopularMovies.mockRejectedValue(new Error("TMDB failure"));

    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const response = await GET(new Request("http://localhost/api/movies"));
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data).toEqual({
        message: "Failed to fetch movies from TMDB",
      });
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
