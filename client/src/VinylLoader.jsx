import "./VinylLoader.css";

function VinylLoader({ isPlaying }) {
  return (
    <div className="la-09 flex flex-col items-center gap-2.5">
      <div className="la-09__deck">
        <span className={`la-09__disc ${isPlaying ? "playing" : "paused"}`}>
          <span className="la-09__spindle"></span>
        </span>
        <span className="la-09__gloss"></span>
      </div>

      <span className="text-[11px] uppercase tracking-[0.2em] text-[#b3b3b3]">
        {isPlaying ? "Playing" : "Paused"}
      </span>
    </div>
  );
}

export default VinylLoader;
