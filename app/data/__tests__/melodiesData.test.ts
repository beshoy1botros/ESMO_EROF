import { describe, expect, it } from "vitest";
import { loadAllVideoData, loadStageVideos, StageKey } from "../melodiesData";
import type { LevelVideos } from "../melodiesData";
import {
  getMelodyAudioUrl,
  MELODY_AUDIO_BASE_URL,
  MELODY_AUDIO_PATH_PATTERN,
} from "../../utils/audioConfig";

function countVideos(stageData: LevelVideos) {
  return Object.values(stageData).reduce(
    (total, videos) => total + (videos?.length ?? 0),
    0,
  );
}

describe("melodies data loaders", () => {
  it("loads a stage on demand", async () => {
    const data = await loadStageVideos(StageKey.Kindergarten);

    expect(data.first.length).toBeGreaterThan(0);
    expect(data.second.length).toBeGreaterThan(0);
  });

  it("builds one audio URL per melody following the documented pattern", async () => {
    const allData = await loadAllVideoData();

    for (const stage of Object.values(StageKey)) {
      const stageData = allData[stage];
      expect(countVideos(stageData)).toBeGreaterThan(0);

      for (const [level, videos] of Object.entries(stageData) as [
        string,
        LevelVideos[keyof LevelVideos],
      ][]) {
        const urls = (videos ?? []).map((_: unknown, index: number) =>
          getMelodyAudioUrl(
            stage,
            level as "first" | "second" | "gifted",
            index + 1,
          ),
        );

        expect(urls).toHaveLength(videos?.length ?? 0);
        expect(new Set(urls).size).toBe(urls.length);
        for (const url of urls) {
          expect(
            url.startsWith(
              `${MELODY_AUDIO_BASE_URL}/melodies/${stage}/${level}/`,
            ),
          ).toBe(true);
          expect(url.endsWith(".mp3")).toBe(true);
        }
      }
    }
  });

  it("keeps the documented pattern in sync with the builder", () => {
    const built = getMelodyAudioUrl("middle", "second", 3);

    expect(built).toBe(`${MELODY_AUDIO_BASE_URL}/melodies/middle/second/3.mp3`);
    expect(MELODY_AUDIO_PATH_PATTERN).toBe(
      "melodies/{stage}/{level}/{number}.mp3",
    );
  });
});
