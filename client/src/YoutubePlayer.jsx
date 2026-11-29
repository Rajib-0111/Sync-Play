import { useEffect, useRef, useState } from "react";
import VinylLoader from "./VinylLoader";

function YouTubePlayer({
  videoId,
  nextTrack,
  previousTrack,
  currentSong,
  onPlayPause,
}) {
  const playerRef = useRef(null);
  const nextTrackRef = useRef(nextTrack);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [volume, setVolume] = useState(100);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    nextTrackRef.current = nextTrack;
  }, [nextTrack]);

  useEffect(() => {
    const loadPlayer = () => {
      playerRef.current = new window.YT.Player("youtube-player", {
        height: "180",
        width: "320",
        videoId: videoId,

        playerVars: {
          playsinline: 1,
        },

        events: {
          onReady: (event) => {
            setDuration(event.target.getDuration());
          },

          onStateChange: (event) => {
            if (event.data === window.YT.PlayerState.PLAYING) {
              setIsPlaying(true);
            }

            if (event.data === window.YT.PlayerState.PAUSED) {
              setIsPlaying(false);
            }

            if (event.data === window.YT.PlayerState.ENDED) {
              setIsPlaying(false);
              setCurrentTime(0);
              nextTrackRef.current();
            }
          },
        },
      });
    };

    if (window.YT) {
      loadPlayer();
      return;
    }

    window.onYouTubeIframeAPIReady = loadPlayer;

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    const playFromSync = () => {
      if (playerRef.current) {
        playerRef.current.playVideo();
      }
    };

    const pauseFromSync = () => {
      if (playerRef.current) {
        playerRef.current.pauseVideo();
      }
    };

    window.addEventListener("sync-play", playFromSync);
    window.addEventListener("sync-pause", pauseFromSync);

    return () => {
      window.removeEventListener("sync-play", playFromSync);
      window.removeEventListener("sync-pause", pauseFromSync);
    };
  }, []);

  useEffect(() => {
    const seekFromSync = (event) => {
      if (playerRef.current) {
        playerRef.current.seekTo(event.detail, true);
        setCurrentTime(event.detail);
      }
    };

    window.addEventListener("sync-seek", seekFromSync);

    return () => {
      window.removeEventListener("sync-seek", seekFromSync);
    };
  }, []);

  useEffect(() => {
    if (!playerRef.current) {
      return;
    }

    playerRef.current.loadVideoById(videoId);

    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [videoId]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (playerRef.current && !isSeeking) {
        const time = playerRef.current.getCurrentTime();

        setCurrentTime(time);
        setDuration(playerRef.current.getDuration());
      }
    }, 500);

    return () => {
      clearInterval(interval);
    };
  }, [isSeeking]);

  const togglePlay = () => {
    if (!playerRef.current) {
      return;
    }

    if (isPlaying) {
      playerRef.current.pauseVideo();
      onPlayPause(false);
    } else {
      playerRef.current.playVideo();
      onPlayPause(true);
    }
  };

  const handleSeek = (e) => {
    const newTime = Number(e.target.value);

    setCurrentTime(newTime);

    if (playerRef.current) {
      playerRef.current.seekTo(newTime, true);
    }

    window.dispatchEvent(
      new CustomEvent("local-seek", {
        detail: newTime,
      }),
    );
  };

  const formatTime = (time) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);

    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const handleVolume = (e) => {
    const newVolume = Number(e.target.value);

    setVolume(newVolume);

    if (playerRef.current) {
      playerRef.current.setVolume(newVolume);

      if (newVolume === 0) {
        playerRef.current.mute();
        setIsMuted(true);
      } else {
        playerRef.current.unMute();
        setIsMuted(false);
      }
    }
  };

  const toggleMute = () => {
    if (!playerRef.current) {
      return;
    }

    if (isMuted) {
      playerRef.current.unMute();
      playerRef.current.setVolume(volume);
      setIsMuted(false);
    } else {
      playerRef.current.mute();
      setIsMuted(true);
    }
  };

  return (
    <div className="w-full max-w-md flex flex-col items-center bg-[#242424] border border-[#282828] rounded-2xl p-6 text-white">
      <div className="hidden">
        <div id="youtube-player"></div>
      </div>

      <div className="w-65 h-65 flex items-center justify-center">
        {currentSong && <VinylLoader isPlaying={isPlaying} />}
      </div>

      <div className="mt-5 text-center w-full border-t border-[#282828] pt-4">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#1db954]">
          Now Playing
        </p>

        <p className="text-base font-semibold text-white mt-1.5 truncate w-full max-w-[240px] sm:max-w-[320px] mx-auto px-2">
          {currentSong ? currentSong.snippet.title : "No song selected"}
        </p>

        <p className="text-xs text-[#b3b3b3] mt-1 truncate">
          {currentSong ? currentSong.snippet.channelTitle : ""}
        </p>
      </div>

      <div className="mt-5 w-full max-w-[320px]">
        <input
          type="range"
          min="0"
          max={duration || 0}
          value={currentTime}
          onMouseDown={() => setIsSeeking(true)}
          onMouseUp={() => setIsSeeking(false)}
          onTouchStart={() => setIsSeeking(true)}
          onTouchEnd={() => setIsSeeking(false)}
          onChange={handleSeek}
          className="w-full cursor-pointer accent-[#1db954]"
        />

        <div className="flex justify-between text-xs text-[#b3b3b3] mt-1 tabular-nums">
          <span>{formatTime(currentTime)}</span>

          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3 w-full max-w-[320px] bg-[#181818] border border-[#282828] rounded-xl px-3.5 py-2.5">
        <button
          type="button"
          onClick={toggleMute}
          className="text-xs uppercase tracking-[0.14em] text-[#b3b3b3] hover:text-[#1db954] transition"
        >
          {isMuted ? "Muted" : "Vol"}
        </button>

        <input
          type="range"
          min="0"
          max="100"
          value={isMuted ? 0 : volume}
          onChange={handleVolume}
          className="flex-1 cursor-pointer accent-[#1db954]"
        />

        <span className="text-xs text-[#b3b3b3] w-8 text-right tabular-nums">
          {isMuted ? 0 : volume}
        </span>
      </div>

      <div className="mt-6 flex items-center gap-4">
        <button
          type="button"
          onClick={previousTrack}
          className="bg-[#181818] border border-[#282828] text-white px-4 py-2.5 rounded-xl text-xs font-medium hover:border-[#1db954] transition"
        >
          Prev
        </button>

        <button
          type="button"
          onClick={togglePlay}
          className="bg-[#1db954] text-[#121212] px-6 py-3 rounded-xl text-sm font-medium hover:bg-[#1ed760] transition"
        >
          {isPlaying ? "Pause" : "Play"}
        </button>

        <button
          type="button"
          onClick={nextTrack}
          className="bg-[#181818] border border-[#282828] text-white px-4 py-2.5 rounded-xl text-xs font-medium hover:border-[#1db954] transition"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export default YouTubePlayer;
