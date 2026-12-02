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

const releaseBase = `${SITE.githubUrl}/releases/download/0.7.1-beta`;

export type Download = { file: string; url: string; size: string; sha256: string };
type WindowsDownloads = Record<"x64" | "arm64", { installer: Download; portable: Download }>;
type MacDownloads = Record<"arm64" | "x64", Download>;

export const RELEASE = {
  version: "0.7.1",
  channel: "Beta",
  date: "2026-12-02",
  notesUrl: `${SITE.githubUrl}/releases/latest`,
  android: {
    file: "Kant-0.7.1.apk",
    url: `${releaseBase}/Kant-0.7.1.apk`,
    size: "6.0 MB",
    sha256: "3b2fa6a7d6c48f1546b826f6e20ea9509f02d90a53278ceb884e54f1ec6a3249",
  },
  linux: {
    file: "Kant-0.7.1.AppImage",
    url: `${releaseBase}/Kant-0.7.1.AppImage`,
    size: "137 MB",
    sha256: "c072db349d8c588d5a7d90d5538e9128aa970675234eaf89e88a768b5e292e62",
  },
  // Windows builds come from the release workflow (0.5.0 on): an installer and
  // a portable exe for each architecture. Leave null for a release without
  // them and the site shows Windows as "not yet".
  windows: {
    x64: {
      installer: {
        file: "Kant-Setup-0.7.1-x64.exe",
        url: `${releaseBase}/Kant-Setup-0.7.1-x64.exe`,
        size: "128 MB",
        sha256: "c2f576db0990cfa2b0d855bf0268b9b71592419a742987940cdc9dbb69e98507",
      },
      portable: {
        file: "Kant-0.7.1-x64-portable.exe",
        url: `${releaseBase}/Kant-0.7.1-x64-portable.exe`,
        size: "127 MB",
        sha256: "0a4f0253bb0a38646f356b85532de52484d4c2788124e4f970666e5495729e92",
      },
    },
    arm64: {
      installer: {
        file: "Kant-Setup-0.7.1-arm64.exe",
        url: `${releaseBase}/Kant-Setup-0.7.1-arm64.exe`,
        size: "128 MB",
        sha256: "81cc799a8927b2e9e8290c796894767009447476f13de7023938ee30d5510fcf",
      },
      portable: {
        file: "Kant-0.7.1-arm64-portable.exe",
        url: `${releaseBase}/Kant-0.7.1-arm64-portable.exe`,
        size: "128 MB",
        sha256: "6978eb15ac3031be97593dd3f6d96dfca49b2eb3dfb571fc68dad26f9aaa8cd9",
      },
    },
  } as WindowsDownloads | null,
  // macOS DMGs (Apple Silicon and Intel) and the iPhone .ipa, from the release
  // workflow (0.6.0 on). Leave null for a release without them and the site
  // shows them as "coming later".
  mac: {
    arm64: {
      file: "Kant-0.7.1-mac-arm64.dmg",
      url: `${releaseBase}/Kant-0.7.1-mac-arm64.dmg`,
      size: "136 MB",
      sha256: "9a6173963511c9cbc4cf4a41496a2ed69d1cdcc1615f6ae64d54ae56d409058a",
    },
    x64: {
      file: "Kant-0.7.1-mac-x64.dmg",
      url: `${releaseBase}/Kant-0.7.1-mac-x64.dmg`,
      size: "141 MB",
      sha256: "43a0c634090ec8c67055719bf9979d9b2a2e88f295215bf9ead7fc5039121ada",
    },
  } as MacDownloads | null,
  ios: {
    file: "Kant-0.7.1.ipa",
    url: `${releaseBase}/Kant-0.7.1.ipa`,
    size: "2.5 MB",
    sha256: "136987392fb49e0d98148198da2da33fe735548c7e7ed5d5f879ca7cc1f61f3b",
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
