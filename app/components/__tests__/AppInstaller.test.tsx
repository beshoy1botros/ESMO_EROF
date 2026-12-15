import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppInstaller } from "../AppInstaller";

const DESKTOP_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

const BANNER_TITLE = /ثبّت التطبيق على جهازك/;

function setUserAgent(ua: string) {
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    value: ua,
  });
}

function openFirstMelody() {
  act(() => {
    window.dispatchEvent(new Event("esmo-melody-opened"));
  });
}

function closeMelody() {
  act(() => {
    window.dispatchEvent(new Event("esmo-melody-closed"));
  });
}

function openAndCloseFirstMelody() {
  openFirstMelody();
  closeMelody();
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  localStorage.clear();
  setUserAgent(ANDROID_UA);
  vi.useFakeTimers();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("AppInstaller", () => {
  it("does not show on arrival", () => {
    render(<AppInstaller />);

    advance(2_000);

    expect(screen.queryByText(BANNER_TITLE)).toBeNull();
  });

  it("shows after the user opens and leaves their first melody", () => {
    render(<AppInstaller />);

    openAndCloseFirstMelody();

    expect(screen.getByText(BANNER_TITLE)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "مش دلوقتي" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "تحميل التطبيق" }),
    ).toBeInTheDocument();
  });

  it("waits for the melody view to close before showing", () => {
    render(<AppInstaller />);

    openFirstMelody();
    expect(screen.queryByText(BANNER_TITLE)).toBeNull();

    advance(60_000);
    expect(screen.queryByText(BANNER_TITLE)).toBeNull();

    closeMelody();
    expect(screen.getByText(BANNER_TITLE)).toBeInTheDocument();
  });

  it("shows after 30 seconds without opening a melody", () => {
    render(<AppInstaller />);

    advance(29_000);
    expect(screen.queryByText(BANNER_TITLE)).toBeNull();

    advance(1_500);
    expect(screen.getByText(BANNER_TITLE)).toBeInTheDocument();
  });

  it("stores dismissal and never shows again", () => {
    render(<AppInstaller />);
    openAndCloseFirstMelody();

    act(() => {
      screen.getByRole("button", { name: "مش دلوقتي" }).click();
    });

    expect(screen.queryByText(BANNER_TITLE)).toBeNull();
    expect(localStorage.getItem("esmo-erof-install-dismissed")).toBe("true");

    cleanup();
    render(<AppInstaller />);
    openAndCloseFirstMelody();
    advance(60_000);

    expect(screen.queryByText(BANNER_TITLE)).toBeNull();
  });

  it("shows at most once per browser", () => {
    render(<AppInstaller />);
    openAndCloseFirstMelody();
    expect(screen.getByText(BANNER_TITLE)).toBeInTheDocument();

    cleanup();
    render(<AppInstaller />);
    openAndCloseFirstMelody();
    advance(60_000);

    expect(screen.queryByText(BANNER_TITLE)).toBeNull();
  });

  it("never shows on desktop", () => {
    setUserAgent(DESKTOP_UA);
    render(<AppInstaller />);

    openAndCloseFirstMelody();
    advance(60_000);

    expect(screen.queryByText(BANNER_TITLE)).toBeNull();
  });

  it("shows on iPhone with Safari instructions when the install prompt is unavailable", () => {
    setUserAgent(IPHONE_UA);
    render(<AppInstaller />);

    openAndCloseFirstMelody();

    act(() => {
      screen.getByRole("button", { name: "تحميل التطبيق" }).click();
    });

    expect(screen.getByText(/إضافة إلى الشاشة الرئيسية/)).toBeInTheDocument();
  });
});
