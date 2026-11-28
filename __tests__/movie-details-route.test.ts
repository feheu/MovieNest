/**
 * @jest-environment node
 */

import { GET } from "@/app/api/movies/[id]/route";
import { getMovieDetails } from "@/lib/tmdb";

jest.mock("@/lib/tmdb", () => ({
  getMovieDetails: jest.fn(),
}));

const mockedGetMovieDetails = jest.mocked(getMovieDetails);

describe("GET /api/movies/[id]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns movie details when request succeeds", async () => {
    const mockMovie = {
      id: 123,
      title: "Batman",
      overview: "A superhero movie",
    };

    mockedGetMovieDetails.mockResolvedValue(mockMovie as never);

    const response = await GET(
      new Request("http://localhost:3000/api/movies/123"),
      { params: Promise.resolve({ id: "123" }) }
    );

    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual(mockMovie);
  });

  test("passes the correct numeric movie ID", async () => {
    const mockMovie = {
      id: 456,
      title: "Movie Two",
    };

    mockedGetMovieDetails.mockResolvedValue(mockMovie as never);

    await GET(
      new Request("http://localhost:3000/api/movies/456"),
      { params: Promise.resolve({ id: "456" }) }
    );

    expect(mockedGetMovieDetails).toHaveBeenCalledWith(456);
  });

  test("returns 500 when fetching movie details fails", async () => {
    mockedGetMovieDetails.mockRejectedValue(
      new Error("TMDB failure")
    );

    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const response = await GET(
      new Request("http://localhost:3000/api/movies/999"),
      { params: Promise.resolve({ id: "999" }) }
    );

    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data).toEqual({
      message: "Failed to fetch movie details",
    });

    consoleSpy.mockRestore();
  });

  test("returns the expected error response structure", async () => {
    mockedGetMovieDetails.mockRejectedValue(
      new Error("Something went wrong")
    );

    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const response = await GET(
      new Request("http://localhost:3000/api/movies/100"),
      { params: Promise.resolve({ id: "100" }) }
    );

    const data = await response.json();

    expect(data).toHaveProperty("message");
    expect(data.message).toBe("Failed to fetch movie details");

    consoleSpy.mockRestore();
  });
});