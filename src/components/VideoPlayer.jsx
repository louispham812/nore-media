import { Plyr } from "plyr-react";
import "plyr/dist/plyr.css";

const VIDEO_BASE_URL = "https://pub-c58cdc739b3e41f093d0676c704c7618.r2.dev";

export default function VideoCard({ src, vertical = false }) {
  const fullSrc = src.startsWith("http") ? src : `${VIDEO_BASE_URL}${src}`;
  const posterSrc = src.startsWith("http") ? undefined : `${fullSrc}.jpg`;

  const plyrOptions = {
    controls: [
      "play-large",
      "play",
      "progress",
      "current-time",
      "mute",
      "volume",
      "fullscreen",
      "settings",
    ],
    settings: ["speed"],
    hideControls: true,
    fullscreen: { enabled: true, fallback: true, iosNative: true },
  };

  return (
    <article
      className={`card video-card${vertical ? " video-card-vertical" : ""} not-played`}
    >
      <Plyr
        source={{
          type: "video",
          sources: [{ src: fullSrc, type: "video/mp4" }],
          poster: posterSrc,
        }}
        options={plyrOptions}
      />
    </article>
  );
}
