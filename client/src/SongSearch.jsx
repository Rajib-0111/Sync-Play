import { useState, useRef } from "react";

function SongSearch({ songs, setSongs, selectSong, addToQueue }) {
  const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY;

  const [query, setQuery] = useState("");

  const searchCache = useRef(new Map());

  const searchSongs = async () => {
    if (!query.trim()) {
      return;
    }

    const searchQuery = query.trim().toLowerCase();

    if (searchCache.current.has(searchQuery)) {
      setSongs(searchCache.current.get(searchQuery));
      return;
    }

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=10&q=${encodeURIComponent(query)}&key=${apiKey}`,
    );

    const data = await response.json();

    if (data.items) {
      searchCache.current.set(searchQuery, data.items);
      setSongs(data.items);
    }
  };

  return (
    <div className="w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          searchSongs();
        }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          placeholder="Search songs..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full min-w-0 bg-[#242424] border border-[#282828] text-white placeholder-[#727272] px-4 py-3 rounded-xl outline-none focus:border-[#1db954] transition"
        />

        <button
          type="submit"
          className="w-full sm:w-auto bg-[#1db954] text-[#121212] px-5 py-3 rounded-xl font-medium hover:bg-[#1ed760] transition"
        >
          Search
        </button>
      </form>

      <div className="mt-6 space-y-2.5">
        {songs.map((song, index) => (
          <div
            key={song.id.videoId || song.etag}
            className="bg-[#181818] border border-[#282828] p-3 rounded-xl flex items-center gap-4 hover:bg-[#242424] transition"
          >
            <img
              src={song.snippet.thumbnails.medium.url}
              alt={song.snippet.title}
              className="w-14 h-14 rounded-lg object-cover flex-shrink-0"
            />

            <p className="text-sm font-medium text-white truncate min-w-0">
              {song.snippet.title}
            </p>
            <div className="flex gap-2 ml-auto flex-shrink-0">
              <button
                type="button"
                onClick={() => selectSong(song.id.videoId, index)}
                className="bg-[#1db954] text-[#121212] px-3 py-2 rounded-lg text-xs font-medium hover:bg-[#1ed760] transition"
              >
                Play
              </button>

              <button
                type="button"
                onClick={() => addToQueue(song)}
                className="bg-[#242424] border border-[#282828] text-white px-3 py-2 rounded-lg text-xs font-medium hover:border-[#1db954] transition"
              >
                + Queue
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default SongSearch;
