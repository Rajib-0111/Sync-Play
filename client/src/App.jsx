import { useEffect, useState, useRef } from "react";
import SongSearch from "./SongSearch";
import YouTubePlayer from "./YouTubePlayer";
import IP from "./ip";

function App() {
  const [videoId, setVideoId] = useState("M7lc1UVf-VE");
  const [songs, setSongs] = useState([]);
  const [playedSongs, setPlayedSongs] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [currentSong, setCurrentSong] = useState(null);
  const [queue, setQueue] = useState([]);
  const [roomId, setRoomId] = useState("");
  const [joinRoomId, setJoinRoomId] = useState("");
  const [hostName, setHostName] = useState("");
  const [userName, setUserName] = useState("");
  const [roomUserNames, setRoomUserNames] = useState([]);
  const [joinMessage, setJoinMessage] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [socket, setSocket] = useState(null);
  const [roomUsers, setRoomUsers] = useState(0);
  const [activeTab, setActiveTab] = useState("music");
  const [messages, setMessages] = useState([]);
  const [chatMessage, setChatMessage] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [notification, setNotification] = useState("");

  const socketRef = useRef(null);
  const roomUsersRef = useRef(roomUsers);
  const chatEndRef = useRef(null);
  const notificationTimerRef = useRef(null);
  const activeTabRef = useRef(activeTab);

  useEffect(() => {
    roomUsersRef.current = roomUsers;
  }, [roomUsers]);

  const sendSyncPayload = (payload) => {
    const activeSocket = socketRef.current || socket;
    if (
      roomUsersRef.current > 1 &&
      activeSocket &&
      activeSocket.readyState === WebSocket.OPEN
    ) {
      activeSocket.send(JSON.stringify(payload));
    }
  };

  const handlePlayPause = (playing) => {
    sendSyncPayload({
      type: "play_pause",
      playing: playing,
    });
  };

  const showNotification = (message) => {
    setNotification(message);

    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }

    notificationTimerRef.current = setTimeout(() => {
      setNotification("");
    }, 3000);
  };

  const addToQueue = (song) => {
    if (isSongAlreadyInQueue(song)) {
      return;
    }
    setQueue((currentQueue) => [...currentQueue, song]);
  };

  const isSongAlreadyInQueue = (song) => {
    return queue.some((item) => item.id.videoId === song.id.videoId);
  };

  const selectSong = (id, index) => {
    setPlayedSongs((currentPlayed) => {
      if (currentPlayed.includes(id)) {
        return currentPlayed;
      }

      return [...currentPlayed, id];
    });
    setVideoId(id);
    setCurrentIndex(index);
    setCurrentSong(songs[index]);
    sendSyncPayload({
      type: "song_change",
      song: songs[index],
    });
  };

  const getRecommendations = async () => {
    if (!currentSong) {
      console.log("No current song");
      return;
    }

    const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY;

    const query = `${currentSong.snippet.title} ${currentSong.snippet.channelTitle}`;

    console.log("Recommendation query:", query);

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=5&q=${encodeURIComponent(query)}&key=${apiKey}`,
    );

    console.log("Response status:", response.status);

    const data = await response.json();

    console.log("Recommendation response:", data);

    if (data.items) {
      setQueue((currentQueue) => [...currentQueue, ...data.items]);
    }
  };

  const generateRecommendations = async () => {
    if (!currentSong) {
      console.log("No current song");
      return;
    }

    const apiKey = import.meta.env.VITE_LASTFM_API_KEY;

    const searchQuery = currentSong.snippet.title;

    const searchResponse = await fetch(
      `https://ws.audioscrobbler.com/2.0/?method=track.search&track=${encodeURIComponent(
        searchQuery,
      )}&api_key=${apiKey}&format=json&limit=5`,
    );

    const searchData = await searchResponse.json();

    if (!searchData.results?.trackmatches?.track) {
      console.log("No Last.fm results");
      return;
    }

    const tracks = searchData.results.trackmatches.track;

    const bestMatch = tracks.reduce((best, track) => {
      return Number(track.listeners) > Number(best.listeners) ? track : best;
    });

    console.log("Best match:", bestMatch.artist, "-", bestMatch.name);

    const artist = bestMatch.artist;
    const trackName = bestMatch.name.includes("-")
      ? bestMatch.name.split("-").pop().trim()
      : bestMatch.name;

    console.log("Searching similar:", artist, "-", trackName);

    const similarResponse = await fetch(
      `https://ws.audioscrobbler.com/2.0/?method=track.getsimilar&artist=${encodeURIComponent(
        artist,
      )}&track=${encodeURIComponent(
        trackName,
      )}&api_key=${import.meta.env.VITE_LASTFM_API_KEY}&format=json&limit=3`,
    );

    const similarData = await similarResponse.json();
    console.log("Last.fm tracks:", similarData.similartracks?.track);

    const similarTracks = similarData.similartracks?.track || [];

    if (similarTracks.length === 0) {
      console.log("No similar songs found");
      return;
    }

    const recommendedSongs = [];

    for (const track of similarTracks) {
      const artist = track.artist.name;
      const trackName = track.name;

      const youtubeResponse = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=2&q=${encodeURIComponent(
          artist + " " + trackName,
        )}&key=${import.meta.env.VITE_YOUTUBE_API_KEY}`,
      );

      const youtubeData = await youtubeResponse.json();

      const youtubeResults = youtubeData.items || [];

      const filteredResults = youtubeResults.filter((video) => {
        const title = video.snippet.title.toLowerCase();

        if (
          title.includes("lyrics") ||
          title.includes("cover") ||
          title.includes("remix") ||
          title.includes("live") ||
          title.includes("slowed") ||
          title.includes("reverb") ||
          title.includes("karaoke") ||
          title.includes("instrumental")
        ) {
          return false;
        }

        return true;
      });

      if (filteredResults.length === 0) {
        continue;
      }

      const selectedVideo = filteredResults[0];

      recommendedSongs.push(selectedVideo);

      console.log(
        "Added:",
        selectedVideo.snippet.title,
        "-",
        selectedVideo.snippet.channelTitle,
      );
    }

    console.log("Recommended YouTube songs:", recommendedSongs);

    if (recommendedSongs.length === 0) {
      return;
    }

    setQueue((currentQueue) => [...currentQueue, ...recommendedSongs]);
  };

  const playRecommendedSong = async () => {
    if (!currentSong) {
      return;
    }

    const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY;

    const query = `${currentSong.snippet.title} music`;

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=5&q=${encodeURIComponent(query)}&key=${apiKey}`,
    );

    const data = await response.json();

    if (!data.items || data.items.length === 0) {
      return;
    }

    const recommendedSongs = data.items.filter((song) => {
      const title = song.snippet.title.toLowerCase();

      if (playedSongs.includes(song.id.videoId)) {
        return false;
      }

      if (song.id.videoId === currentSong.id.videoId) {
        return false;
      }

      if (
        title.includes("cover") ||
        title.includes("remix") ||
        title.includes("live") ||
        title.includes("slowed") ||
        title.includes("reverb") ||
        title.includes("instrumental") ||
        title.includes("karaoke")
      ) {
        return false;
      }

      return true;
    });

    if (recommendedSongs.length === 0) {
      return;
    }

    const nextSong = recommendedSongs[0];

    setQueue(recommendedSongs.slice(1));

    setVideoId(nextSong.id.videoId);
    setCurrentSong(nextSong);
    setCurrentIndex(-1);

    sendSyncPayload({
      type: "song_change",
      song: nextSong,
    });
  };

  const connectToRoom = (roomId) => {
    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
      setSocket(null);
    }

    const ws = new WebSocket(
      `wss://${IP}/ws/${roomId.toUpperCase()}?user_name=${encodeURIComponent(userName)}`,
    );

    socketRef.current = ws;

    ws.onopen = () => {
      console.log("WebSocket Connected");
      setSocket(ws);
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);

      console.log("Server:", data);

      if (data.type === "room_status") {
        setRoomUsers(data.users);
        roomUsersRef.current = data.users;
        setRoomUserNames(data.names);
        setHostName(data.host);
      }

      if (data.type === "song_change") {
        const song = data.song;

        setVideoId(song.id.videoId);
        setCurrentSong(song);

        setSongs((currentSongs) => {
          const existingIndex = currentSongs.findIndex(
            (item) => item.id.videoId === song.id.videoId,
          );

          if (existingIndex !== -1) {
            setCurrentIndex(existingIndex);
            return currentSongs;
          }

          const newSongs = [...currentSongs, song];

          setCurrentIndex(newSongs.length - 1);

          return newSongs;
        });
      }

      if (data.type === "play_pause") {
        if (data.playing) {
          window.dispatchEvent(new CustomEvent("sync-play"));
        } else {
          window.dispatchEvent(new CustomEvent("sync-pause"));
        }
      }

      if (data.type === "seek") {
        window.dispatchEvent(
          new CustomEvent("sync-seek", {
            detail: data.time,
          }),
        );
      }

      if (data.type === "chat") {
        setMessages((currentMessages) => [...currentMessages, data]);
        if (activeTabRef.current !== "chat") {
          showNotification(`New message from ${data.name}`);
        }
      }
      if (data.type === "room_event") {
        if (data.event === "join") {
          showNotification(`${data.name} joined the room`);
        }

        if (data.event === "leave") {
          showNotification(`${data.name} left the room`);
        }
      }
    };

    ws.onclose = () => {
      console.log("WebSocket Disconnected");

      if (socketRef.current === ws) {
        socketRef.current = null;
        setSocket(null);
      }
    };

    ws.onerror = (error) => {
      console.log("WebSocket Error:", error);
    };
  };

  const sendChatMessage = () => {
    if (!chatMessage.trim()) return;

    const activeSocket = socketRef.current || socket;
    if (
      roomUsersRef.current > 1 &&
      activeSocket &&
      activeSocket.readyState === WebSocket.OPEN
    ) {
      const message = {
        type: "chat",
        name: userName,
        message: chatMessage,
      };

      activeSocket.send(JSON.stringify(message));

      setMessages((currentMessages) => [...currentMessages, message]);

      setChatMessage("");
    }
  };

  useEffect(() => {
    const handleLocalSeek = (event) => {
      sendSyncPayload({
        type: "seek",
        time: event.detail,
      });
    };

    window.addEventListener("local-seek", handleLocalSeek);

    return () => {
      window.removeEventListener("local-seek", handleLocalSeek);
    };
  }, [roomUsers, socket]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const joinRoom = async () => {
    console.log("Join started:", performance.now());

    if (isJoining) return;

    if (!userName.trim()) {
      setJoinMessage("Please enter your name first.");
      return;
    }

    if (!joinRoomId.trim()) {
      setJoinMessage("Please enter a Room ID.");
      return;
    }

    setIsJoining(true);
    setJoinMessage("");

    try {
      const response = await fetch(
        `https://${IP}/api/rooms/join?room_id=${joinRoomId.trim().toUpperCase()}&user_name=${encodeURIComponent(userName)}`,
        {
          method: "POST",
        },
      );

      console.log("API response:", performance.now());

      const data = await response.json();

      if (!response.ok) {
        setJoinMessage(data.detail || "Room Not Found");
        setIsJoining(false);
        return;
      }

      setJoinMessage(`Joined Room : ${data.room_id}`);

      connectToRoom(data.room_id);

      setIsJoining(false);
    } catch (error) {
      console.log("Join error:", error);
      setJoinMessage("Could not connect to server.");
      setIsJoining(false);
    }
  };

  const createRoom = async () => {
    if (!userName.trim()) {
      setJoinMessage("Please enter your name first.");
      return;
    }
    const response = await fetch(
      `https://${IP}/api/rooms/create?user_name=${encodeURIComponent(userName)}`,
      {
        method: "POST",
      },
    );

    console.log("Response:", response);

    const data = await response.json();

    console.log("Data:", data);

    setRoomId(data.room_id);

    console.log("Room ID:", data.room_id);

    connectToRoom(data.room_id);
  };

  const nextTrack = () => {
    if (queue.length > 0) {
      const nextSong = queue[0];

      setQueue((currentQueue) => currentQueue.slice(1));

      setVideoId(nextSong.id.videoId);
      setCurrentSong(nextSong);

      sendSyncPayload({
        type: "song_change",
        song: nextSong,
      });

      return;
    }

    generateRecommendations();
  };

  const previousTrack = () => {
    if (songs.length === 0) {
      return;
    }

    if (currentIndex > 0) {
      const previousIndex = currentIndex - 1;

      setVideoId(songs[previousIndex].id.videoId);
      setCurrentIndex(previousIndex);
      setCurrentSong(songs[previousIndex]);
      sendSyncPayload({
        type: "song_change",
        song: songs[previousIndex],
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] text-white px-4 sm:px-6 py-8 sm:py-10">
      {notification && (
        <div className="fixed bottom-6 right-4 left-4 sm:left-auto sm:right-6 z-50 sm:max-w-sm bg-[#181818] border border-[#1db954]/60 text-white px-4 py-3 rounded-xl">
          {notification}
        </div>
      )}

      <header className="max-w-6xl mx-auto mb-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#282828] pb-6">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <span className="w-2 h-2 rounded-full bg-[#1db954]" />
              <span className="text-xs uppercase tracking-[0.22em] text-[#b3b3b3]">
                Listening Session
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Sync<span className="text-[#1db954]">Play</span>
            </h1>

            <p className="mt-1.5 text-sm text-[#b3b3b3]">
              Shared queue, synced playback, and room chat in one place.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#b3b3b3] bg-[#181818] border border-[#282828] px-3.5 py-2 rounded-xl">
            <span className="text-white font-medium">
              {roomId || joinRoomId
                ? `Room ${(roomId || joinRoomId).toUpperCase()}`
                : "Solo"}
            </span>
            <span className="text-[#535353]">/</span>
            <span>
              {roomUsers > 0
                ? `${roomUsers} ${roomUsers === 1 ? "listener" : "listeners"}`
                : "Offline"}
            </span>
            {hostName && (
              <>
                <span className="text-[#535353]">/</span>
                <span className="text-[#1db954]">Host: {hostName}</span>
              </>
            )}
          </div>
        </div>

        <nav className="mt-6 flex justify-start">
          <div className="inline-flex items-center gap-1 p-1 bg-[#181818] border border-[#282828] rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab("room")}
              className={
                activeTab === "room"
                  ? "min-w-[88px] px-4 py-2 rounded-lg text-sm font-medium bg-[#1db954] text-[#121212] transition"
                  : "min-w-[88px] px-4 py-2 rounded-lg text-sm font-medium text-[#b3b3b3] hover:text-white transition"
              }
            >
              Room
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("music")}
              className={
                activeTab === "music"
                  ? "min-w-[88px] px-4 py-2 rounded-lg text-sm font-medium bg-[#1db954] text-[#121212] transition"
                  : "min-w-[88px] px-4 py-2 rounded-lg text-sm font-medium text-[#b3b3b3] hover:text-white transition"
              }
            >
              Music
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("chat")}
              className={
                activeTab === "chat"
                  ? "min-w-[88px] px-4 py-2 rounded-lg text-sm font-medium bg-[#1db954] text-[#121212] transition"
                  : "min-w-[88px] px-4 py-2 rounded-lg text-sm font-medium text-[#b3b3b3] hover:text-white transition"
              }
            >
              Chat
            </button>
          </div>
        </nav>
      </header>

      <main className="max-w-6xl mx-auto">
        {activeTab === "room" && (
          <section className="bg-[#181818] border border-[#282828] rounded-2xl p-5 sm:p-6 mb-8">
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-white">Room Setup</h2>
              <p className="text-sm text-[#b3b3b3] mt-1">
                Set your name to create a new room or join an active session.
              </p>
            </div>

            <div className="mb-6">
              <label className="block text-xs uppercase tracking-[0.14em] text-[#b3b3b3] mb-2">
                Your Name
              </label>

              <input
                type="text"
                placeholder="Enter your name"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full bg-[#242424] border border-[#282828] text-white placeholder-[#727272] px-4 py-3 rounded-xl outline-none focus:border-[#1db954] transition"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#242424] border border-[#282828] rounded-xl p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white mb-1">
                    Create a Room
                  </h3>

                  <p className="text-sm text-[#b3b3b3] mb-5">
                    Generate a room code and invite others to listen in sync.
                  </p>
                </div>

                <div>
                  <button
                    onClick={createRoom}
                    className="w-full bg-[#1db954] text-[#121212] px-5 py-3 rounded-xl font-medium hover:bg-[#1ed760] transition"
                  >
                    Create Room
                  </button>

                  {roomId && (
                    <div className="mt-5 bg-[#181818] border border-[#282828] rounded-xl p-4">
                      <p className="text-xs uppercase tracking-[0.14em] text-[#b3b3b3] mb-1">
                        Your Room ID
                      </p>

                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xl font-semibold tracking-[0.22em] text-white">
                          {roomId}
                        </p>

                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(roomId);
                            setCopyMessage("Room ID copied!");
                            setTimeout(() => setCopyMessage(""), 2000);
                          }}
                          className="text-sm font-medium text-[#1db954] hover:text-[#1ed760] transition"
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-[#242424] border border-[#282828] rounded-xl p-5 sm:p-6">
                <h3 className="text-lg font-semibold text-white mb-1">
                  Join a Room
                </h3>

                <p className="text-sm text-[#b3b3b3] mb-5">
                  Enter an existing room ID to jump into the current playback
                  queue.
                </p>

                <label className="block text-xs uppercase tracking-[0.14em] text-[#b3b3b3] mb-2">
                  Room ID
                </label>

                <input
                  type="text"
                  placeholder="Enter Room ID"
                  value={joinRoomId}
                  onChange={(e) => setJoinRoomId(e.target.value)}
                  className="w-full bg-[#181818] border border-[#282828] text-white placeholder-[#727272] px-4 py-3 rounded-xl outline-none focus:border-[#1db954] transition uppercase"
                />

                <button
                  onClick={joinRoom}
                  className="w-full mt-4 bg-[#181818] border border-[#282828] text-white px-5 py-3 rounded-xl font-medium hover:border-[#1db954] transition"
                >
                  {isJoining ? "Joining..." : "Join Room"}
                </button>
              </div>
            </div>

            {joinMessage && (
              <div className="mt-6 bg-[#242424] border border-[#282828] rounded-xl px-4 py-3">
                <p className="text-sm text-white">{joinMessage}</p>
              </div>
            )}

            {roomUserNames.length > 0 && (
              <div className="mt-6 bg-[#242424] border border-[#282828] rounded-xl p-5 sm:p-6">
                <div className="flex items-baseline justify-between mb-4">
                  <h3 className="text-lg font-semibold text-white">
                    People in Room
                  </h3>

                  <p className="text-xs text-[#b3b3b3]">
                    {roomUsers} {roomUsers === 1 ? "person" : "people"}{" "}
                    connected
                  </p>
                </div>

                <div className="space-y-2">
                  {roomUserNames.map((name, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between bg-[#181818] border border-[#282828] px-4 py-3 rounded-xl"
                    >
                      <span className="text-white font-medium">{name}</span>

                      {name === hostName && (
                        <span className="text-xs font-medium text-[#1db954] bg-[#1db954]/10 border border-[#1db954]/30 px-2.5 py-1 rounded-full">
                          Host
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        <div
          className={`grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-6 lg:gap-8 ${
            activeTab === "music" ? "grid" : "hidden"
          }`}
        >
          <section className="bg-[#181818] border border-[#282828] rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#282828]">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-[#1db954] mb-1">
                  Library & Queue
                </p>

                <h2 className="text-2xl font-semibold text-white">
                  Search Music
                </h2>
              </div>

              <span className="text-xs text-[#b3b3b3] bg-[#242424] border border-[#282828] px-3 py-1.5 rounded-lg">
                {queue.length} queued
              </span>
            </div>

            <SongSearch
              setVideoId={setVideoId}
              songs={songs}
              setSongs={setSongs}
              selectSong={selectSong}
              addToQueue={addToQueue}
            />

            <button
              onClick={generateRecommendations}
              className="mt-4 w-full flex items-center justify-center gap-2 bg-[#242424] border border-[#282828] text-white px-4 py-3 rounded-xl text-sm font-medium hover:border-[#1db954] transition"
            >
              <span className="text-[#1db954]">+</span>
              Generate Recommendations
            </button>

            {queue.length > 0 && (
              <div className="mt-6 bg-[#242424] border border-[#282828] rounded-xl p-4 sm:p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Up Next
                    </h2>

                    <p className="text-xs text-[#b3b3b3] mt-0.5">
                      {queue.length} {queue.length === 1 ? "song" : "songs"}{" "}
                      queued
                    </p>
                  </div>

                  <span className="text-xs text-[#1db954] bg-[#1db954]/10 border border-[#1db954]/30 px-2.5 py-1 rounded-full">
                    Queue
                  </span>
                </div>

                <div className="space-y-2.5">
                  {queue.map((song, index) => (
                    <div
                      key={`${song.id.videoId}-${index}`}
                      className="bg-[#181818] border border-[#282828] p-3 rounded-xl flex items-center gap-3 hover:bg-[#242424] transition"
                    >
                      <img
                        src={song.snippet.thumbnails.default.url}
                        alt={song.snippet.title}
                        className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                      />

                      <div className="min-w-0">
                        <p className="text-sm text-white font-medium truncate">
                          {song.snippet.title}
                        </p>

                        <p className="text-xs text-[#b3b3b3] truncate mt-0.5">
                          {song.snippet.channelTitle}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="bg-[#181818] border border-[#282828] rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center">
            <YouTubePlayer
              videoId={videoId}
              nextTrack={nextTrack}
              previousTrack={previousTrack}
              currentSong={currentSong}
              onPlayPause={handlePlayPause}
            />
          </section>
        </div>

        {activeTab === "chat" && (
          <section className="bg-[#181818] border border-[#282828] rounded-2xl p-5 sm:p-6">
            <h2 className="text-xl font-semibold text-white mb-5">Room Chat</h2>

            {roomUsers <= 1 ? (
              <p className="text-sm text-[#b3b3b3]">
                Chat will be available when someone joins the room.
              </p>
            ) : (
              <div>
                <div className="bg-[#242424] border border-[#282828] rounded-xl p-4 h-80 overflow-y-auto space-y-3">
                  {messages.length === 0 ? (
                    <p className="text-sm text-[#b3b3b3] text-center py-8">
                      No messages yet.
                    </p>
                  ) : (
                    messages.map((msg, index) => {
                      const isMe = msg.name === userName;

                      return (
                        <div
                          key={index}
                          className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[85%] px-4 py-3 rounded-xl border ${
                              isMe
                                ? "bg-[#1db954]/15 border-[#1db954]/40 text-white"
                                : "bg-[#181818] border-[#282828] text-white"
                            }`}
                          >
                            <p
                              className={`text-xs mb-1 font-medium ${
                                isMe ? "text-[#1db954]" : "text-[#b3b3b3]"
                              }`}
                            >
                              {msg.name}
                            </p>

                            <p className="text-sm break-words">{msg.message}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="flex gap-3 mt-4">
                  <input
                    type="text"
                    placeholder="Type a message..."
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        sendChatMessage();
                      }
                    }}
                    className="flex-1 min-w-0 bg-[#242424] border border-[#282828] text-white placeholder-[#727272] px-4 py-3 rounded-xl outline-none focus:border-[#1db954] transition"
                  />

                  <button
                    onClick={sendChatMessage}
                    className="bg-[#1db954] text-[#121212] px-5 py-3 rounded-xl font-medium hover:bg-[#1ed760] transition"
                  >
                    Send
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {copyMessage && (
        <div className="fixed bottom-6 right-6 bg-[#181818] border border-[#1db954]/60 text-white px-4 py-3 rounded-xl">
          {copyMessage}
        </div>
      )}
    </div>
  );
}

export default App;
