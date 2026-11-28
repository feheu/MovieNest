
/**
 * @jest-environment node
 */

import { GET } from "@/app/api/movies/search/route";
import { NextRequest } from "next/server";
import { searchMovies } from "@/lib/tmdb";

jest.mock("next/server", () => {
  const actual = jest.requireActual("next/server");

  return {
    ...actual,
    connection: jest.fn().mockResolvedValue(undefined),
  };
});

jest.mock("@/lib/tmdb", () => ({
  searchMovies: jest.fn(),
}));

const mockedSearchMovies = jest.mocked(searchMovies);

describe("GET /api/movies/search", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns an empty array when query is missing", async () => {
    const request = new NextRequest(
      "http://localhost:3000/api/movies/search"
    );

    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({ results: [] });
    expect(mockedSearchMovies).not.toHaveBeenCalled();
  });

  test("returns an empty array when query is whitespace", async () => {
    const request = new NextRequest(
      "http://localhost:3000/api/movies/search?query=%20%20%20"
    );

    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({ results: [] });
    expect(mockedSearchMovies).not.toHaveBeenCalled();
  });

  test("returns movies when search succeeds", async () => {
    const mockMovies = [
      { id: 1, title: "Movie One" },
      { id: 2, title: "Movie Two" },
    ];

    mockedSearchMovies.mockResolvedValue(mockMovies as never);

    const request = new NextRequest(
      "http://localhost:3000/api/movies/search?query=Batman"
    );

    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual(mockMovies);
    expect(mockedSearchMovies).toHaveBeenCalledWith("Batman");
  });

  test("returns 500 when search fails", async () => {
    mockedSearchMovies.mockRejectedValue(new Error("TMDB failure"));

    const request = new NextRequest(
      "http://localhost:3000/api/movies/search?query=Batman"
    );

    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const response = await GET(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data).toEqual({ error: "Failed to search movies" });
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
