// Single source of truth for names, links and release info. Everything on the
// site reads from here — bump RELEASE when a new build ships.
export const SITE = {
  name: "Kant",
  domain: "kant.network",
  url: "https://kant.network",
  tagline: "Private messaging, with no one in the middle.",
  description:
    "Kant is a free, end-to-end encrypted messenger that sends your messages straight to the people you talk to. No phone number, no email, and no company server keeping a copy.",
  discordUrl: "https://discord.gg/kdn2tAPtRX",
  githubUrl: "https://github.com/CecuTheMag/Kant",
};

const releaseBase = `${SITE.githubUrl}/releases/download/0.7.4-beta`;

export type Download = { file: string; url: string; size: string; sha256: string };
type WindowsDownloads = Record<"x64" | "arm64", { installer: Download; portable: Download }>;
type MacDownloads = Record<"arm64" | "x64", Download>;

export const RELEASE = {
  version: "0.7.4",
  channel: "Beta",
  date: "2026-12-04",
  notesUrl: `${SITE.githubUrl}/releases/latest`,
  android: {
    file: "Kant-0.7.4.apk",
    url: `${releaseBase}/Kant-0.7.4.apk`,
    size: "6.0 MB",
    sha256: "bc2fb7c1be94b48be499308d59386f5232148acd7b487b254468f615a6a264ac",
  },
  linux: {
    file: "Kant-0.7.4.AppImage",
    url: `${releaseBase}/Kant-0.7.4.AppImage`,
    size: "137 MB",
    sha256: "b1fc42043dbd586cd3e2219f26120e07cebab8a6854c14b2a206151b69b31c4a",
  },
  // Windows builds come from the release workflow (0.5.0 on): an installer and
  // a portable exe for each architecture. Leave null for a release without
  // them and the site shows Windows as "not yet".
  windows: {
    x64: {
      installer: {
        file: "Kant-Setup-0.7.4-x64.exe",
        url: `${releaseBase}/Kant-Setup-0.7.4-x64.exe`,
        size: "128 MB",
        sha256: "530de00e8b05e249f86c81bff67c42ce5da10861aa6aa2cdb53da938811f2878",
      },
      portable: {
        file: "Kant-0.7.4-x64-portable.exe",
        url: `${releaseBase}/Kant-0.7.4-x64-portable.exe`,
        size: "127 MB",
        sha256: "f762a7fe4d9e295de041a8309bf176979bcf09e5495817de285a1d38cdb60698",
      },
    },
    arm64: {
      installer: {
        file: "Kant-Setup-0.7.4-arm64.exe",
        url: `${releaseBase}/Kant-Setup-0.7.4-arm64.exe`,
        size: "128 MB",
        sha256: "7648a6396dc5a126e29183933c4f81bca0c942cb73dad87b2b997a2f5b5e453d",
      },
      portable: {
        file: "Kant-0.7.4-arm64-portable.exe",
        url: `${releaseBase}/Kant-0.7.4-arm64-portable.exe`,
        size: "128 MB",
        sha256: "9019d6112b7c7450f12d56075657a41fc5cfbd372eb473fa81b9a23495014a2d",
      },
    },
  } as WindowsDownloads | null,
  // macOS DMGs (Apple Silicon and Intel) and the iPhone .ipa, from the release
  // workflow (0.6.0 on). Leave null for a release without them and the site
  // shows them as "coming later".
  mac: {
    arm64: {
      file: "Kant-0.7.4-mac-arm64.dmg",
      url: `${releaseBase}/Kant-0.7.4-mac-arm64.dmg`,
      size: "135 MB",
      sha256: "d4da1815d974afd173f140df96980d0f0141e0be754091da71422125b8cc68bb",
    },
    x64: {
      file: "Kant-0.7.4-mac-x64.dmg",
      url: `${releaseBase}/Kant-0.7.4-mac-x64.dmg`,
      size: "141 MB",
      sha256: "72b3349dcbb12f1c4cf8a3d73b650f59d242afc20f16d063252792cc09daa2c5",
    },
  } as MacDownloads | null,
  ios: {
    file: "Kant-0.7.4.ipa",
    url: `${releaseBase}/Kant-0.7.4.ipa`,
    size: "2.5 MB",
    sha256: "e3334219129aa68d4ab33403881987ac49b8061b65db4efeed3d12f519ebb54d",
  } as Download | null,
};

/** Every Windows file in this release, for checksums and listings. */
export const WINDOWS_FILES: Download[] = RELEASE.windows
  ? [RELEASE.windows.x64.installer, RELEASE.windows.x64.portable, RELEASE.windows.arm64.installer, RELEASE.windows.arm64.portable]
  : [];

/** Every file in this release, in the order the download page lists fingerprints. */
export const ALL_FILES: Download[] = [
  RELEASE.android,
  RELEASE.linux,
  ...WINDOWS_FILES,
  ...(RELEASE.mac ? [RELEASE.mac.arm64, RELEASE.mac.x64] : []),
  ...(RELEASE.ios ? [RELEASE.ios] : []),
];

/** The platforms this release ships for, e.g. ["Android", "Linux", "Windows"]. */
export const PLATFORM_LIST: string[] = [
  "Android",
  "Linux",
  ...(RELEASE.windows ? ["Windows"] : []),
  ...(RELEASE.mac ? ["macOS"] : []),
  ...(RELEASE.ios ? ["iPhone"] : []),
];

/** "Android, Linux and Windows" — the platforms this release ships for. */
export const PLATFORMS = PLATFORM_LIST.length > 1
  ? `${PLATFORM_LIST.slice(0, -1).join(", ")} and ${PLATFORM_LIST[PLATFORM_LIST.length - 1]}`
  : PLATFORM_LIST[0];

export const NAV_LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/security", label: "Privacy" },
  { href: "/why-kant", label: "Why Kant" },
  { href: "/community", label: "Community" },
];
