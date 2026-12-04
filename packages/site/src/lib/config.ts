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

const releaseBase = `${SITE.githubUrl}/releases/download/0.7.3-beta`;

export type Download = { file: string; url: string; size: string; sha256: string };
type WindowsDownloads = Record<"x64" | "arm64", { installer: Download; portable: Download }>;
type MacDownloads = Record<"arm64" | "x64", Download>;

export const RELEASE = {
  version: "0.7.3",
  channel: "Beta",
  date: "2026-12-04",
  notesUrl: `${SITE.githubUrl}/releases/latest`,
  android: {
    file: "Kant-0.7.3.apk",
    url: `${releaseBase}/Kant-0.7.3.apk`,
    size: "6.0 MB",
    sha256: "bda96dd82ba2b97567402364a4eb8fedeeb3358c5a4f248cc7b62dd7ec336c75",
  },
  linux: {
    file: "Kant-0.7.3.AppImage",
    url: `${releaseBase}/Kant-0.7.3.AppImage`,
    size: "137 MB",
    sha256: "a89b87589e3c29ac76808d454942c4c633a9c5b72bfee0c1f5618fd8000c0f47",
  },
  // Windows builds come from the release workflow (0.5.0 on): an installer and
  // a portable exe for each architecture. Leave null for a release without
  // them and the site shows Windows as "not yet".
  windows: {
    x64: {
      installer: {
        file: "Kant-Setup-0.7.3-x64.exe",
        url: `${releaseBase}/Kant-Setup-0.7.3-x64.exe`,
        size: "128 MB",
        sha256: "babd967205aad9f8484822acf612027457b3ae0530973fe22cabfc8b28560150",
      },
      portable: {
        file: "Kant-0.7.3-x64-portable.exe",
        url: `${releaseBase}/Kant-0.7.3-x64-portable.exe`,
        size: "127 MB",
        sha256: "3a6694129c79f3f956ab402d10dacbe7cc72fbf0c77838d0e00fab0b547033cd",
      },
    },
    arm64: {
      installer: {
        file: "Kant-Setup-0.7.3-arm64.exe",
        url: `${releaseBase}/Kant-Setup-0.7.3-arm64.exe`,
        size: "128 MB",
        sha256: "466f0b2d3a06a95c2b57cc0b3e9bcf6f4043f8363a2d98bdfa2440599ca2a2f8",
      },
      portable: {
        file: "Kant-0.7.3-arm64-portable.exe",
        url: `${releaseBase}/Kant-0.7.3-arm64-portable.exe`,
        size: "128 MB",
        sha256: "aa12a56a6cd32a53c4586eeba34033df26c7d33cdba7707d09b83f878c3e7706",
      },
    },
  } as WindowsDownloads | null,
  // macOS DMGs (Apple Silicon and Intel) and the iPhone .ipa, from the release
  // workflow (0.6.0 on). Leave null for a release without them and the site
  // shows them as "coming later".
  mac: {
    arm64: {
      file: "Kant-0.7.3-mac-arm64.dmg",
      url: `${releaseBase}/Kant-0.7.3-mac-arm64.dmg`,
      size: "136 MB",
      sha256: "0d5307d9eef2e2dbdeeaf00e69ae7449937587e40cbb06b3c06bd6a3680e06e3",
    },
    x64: {
      file: "Kant-0.7.3-mac-x64.dmg",
      url: `${releaseBase}/Kant-0.7.3-mac-x64.dmg`,
      size: "141 MB",
      sha256: "4e0b970613c1b9b9614c9d8c5781dec3e234bda979297bb870e367670d8bee8c",
    },
  } as MacDownloads | null,
  ios: {
    file: "Kant-0.7.3.ipa",
    url: `${releaseBase}/Kant-0.7.3.ipa`,
    size: "2.5 MB",
    sha256: "1c5f7faf92c476379a30c71a066bd07199cb4885cf64bbb65c6cece5566794bc",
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
