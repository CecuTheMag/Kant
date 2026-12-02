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

const releaseBase = `${SITE.githubUrl}/releases/download/0.7.2-beta`;

export type Download = { file: string; url: string; size: string; sha256: string };
type WindowsDownloads = Record<"x64" | "arm64", { installer: Download; portable: Download }>;
type MacDownloads = Record<"arm64" | "x64", Download>;

export const RELEASE = {
  version: "0.7.2",
  channel: "Beta",
  date: "2026-12-02",
  notesUrl: `${SITE.githubUrl}/releases/latest`,
  android: {
    file: "Kant-0.7.2.apk",
    url: `${releaseBase}/Kant-0.7.2.apk`,
    size: "6.0 MB",
    sha256: "3331dd199c8c120547e11a6cece3c9509c65164be691a43e933c2a1310903c7c",
  },
  linux: {
    file: "Kant-0.7.2.AppImage",
    url: `${releaseBase}/Kant-0.7.2.AppImage`,
    size: "137 MB",
    sha256: "bf902e197e4b9dc1ae5332417ad3c705b6cabd308b801f4e53ad30e442dcdf1a",
  },
  // Windows builds come from the release workflow (0.5.0 on): an installer and
  // a portable exe for each architecture. Leave null for a release without
  // them and the site shows Windows as "not yet".
  windows: {
    x64: {
      installer: {
        file: "Kant-Setup-0.7.2-x64.exe",
        url: `${releaseBase}/Kant-Setup-0.7.2-x64.exe`,
        size: "128 MB",
        sha256: "f5e587d67eb4e47c05db626576cc90ec8dfb09fe210ae77283986ed16a963904",
      },
      portable: {
        file: "Kant-0.7.2-x64-portable.exe",
        url: `${releaseBase}/Kant-0.7.2-x64-portable.exe`,
        size: "127 MB",
        sha256: "1258b849afd55bb39c18752ebdfd169c11e0d0a92eec0f7c42bdb48c865eb669",
      },
    },
    arm64: {
      installer: {
        file: "Kant-Setup-0.7.2-arm64.exe",
        url: `${releaseBase}/Kant-Setup-0.7.2-arm64.exe`,
        size: "128 MB",
        sha256: "8cbf35e61c268caf9adea45562f747abab6a8c56adb70ff43ca09dd3633fbbb3",
      },
      portable: {
        file: "Kant-0.7.2-arm64-portable.exe",
        url: `${releaseBase}/Kant-0.7.2-arm64-portable.exe`,
        size: "128 MB",
        sha256: "2804332fa797e06b1f5a9de57fc87cb04f51b9764066bd9b88e3e2b73e856dc6",
      },
    },
  } as WindowsDownloads | null,
  // macOS DMGs (Apple Silicon and Intel) and the iPhone .ipa, from the release
  // workflow (0.6.0 on). Leave null for a release without them and the site
  // shows them as "coming later".
  mac: {
    arm64: {
      file: "Kant-0.7.2-mac-arm64.dmg",
      url: `${releaseBase}/Kant-0.7.2-mac-arm64.dmg`,
      size: "136 MB",
      sha256: "e23c39420734178c1d865de63c6b65a6408dd4bc3a777cb960f2cd9c924a67bf",
    },
    x64: {
      file: "Kant-0.7.2-mac-x64.dmg",
      url: `${releaseBase}/Kant-0.7.2-mac-x64.dmg`,
      size: "141 MB",
      sha256: "9fa687babd38e93674ec605d09dcab1612a89201ddafeb387a4b8a54c09f3f30",
    },
  } as MacDownloads | null,
  ios: {
    file: "Kant-0.7.2.ipa",
    url: `${releaseBase}/Kant-0.7.2.ipa`,
    size: "2.5 MB",
    sha256: "09875ae5eec6f4b7e7ec37ac3b0352e9c46a68011ef1fb3a4dc08b2b864e51d7",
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
