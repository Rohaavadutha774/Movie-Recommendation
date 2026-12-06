
const GENRES = [
  28, 12, 16, 35, 80, 18, 14, 27,
  9648, 10749, 878, 53, 10752, 37
];

const LANGUAGES = [
  "te", "hi", "ta", "ml", "kn",
  "en", "ko", "ja", "fr", "es",
  "it", "de", "zh"
];

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Method not allowed" })
    };
  }

  const token = process.env.TMDB_ACCESS_TOKEN;

  if (!token) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "TMDB token is not configured" })
    };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const excluded = new Set(
      Array.isArray(body.exclude) ? body.exclude.map(String) : []
    );

    const headers = {
      Authorization: `Bearer ${token}`,
      accept: "application/json"
    };

    // Try several random language and genre combinations.
    for (let attempt = 0; attempt < 12; attempt++) {
      const language =
        LANGUAGES[Math.floor(Math.random() * LANGUAGES.length)];

      const genre =
        GENRES[Math.floor(Math.random() * GENRES.length)];

      const page = Math.floor(Math.random() * 20) + 1;

      const url = new URL(
        "https://api.themoviedb.org/3/discover/movie"
      );

      url.searchParams.set("include_adult", "false");
      url.searchParams.set("include_video", "false");
      url.searchParams.set("language", "en-US");
      url.searchParams.set("with_original_language", language);
      url.searchParams.set("with_genres", String(genre));
      url.searchParams.set("sort_by", "popularity.desc");
      url.searchParams.set("vote_count.gte", "5");
      url.searchParams.set("page", String(page));

      const response = await fetch(url, { headers });

      if (!response.ok) {
        throw new Error(`TMDB returned ${response.status}`);
      }

      const data = await response.json();

      const available = (data.results || []).filter(movie =>
        movie.id &&
        !excluded.has(String(movie.id)) &&
        movie.poster_path
      );

      if (!available.length) continue;

      const movie =
        available[Math.floor(Math.random() * available.length)];

      return {
        statusCode: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store"
        },
        body: JSON.stringify({
          id: movie.id,
          title: movie.title,
          year: movie.release_date
            ? movie.release_date.slice(0, 4)
            : null,
          language: movie.original_language,
          rating: movie.vote_average
            ? movie.vote_average.toFixed(1)
            : null,
          overview: movie.overview,
          poster: movie.poster_path
            ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
            : null
        })
      };
    }

    return {
      statusCode: 503,
      body: JSON.stringify({
        error: "No new movie found. Please try again."
      })
    };

  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "Unable to fetch a movie. Please try again."
      })
    };
  }
};
