const paths = {
  arrow: "M4 12h16m-7-7 7 7-7 7",
  external: "M5 19 19 5M6 5h13v13",
  close: "M5 5l14 14M5 19 19 5",
  check: "m4 12 5 5L20 6",
  chevron: "m6 9 6 6 6-6",
  link: "M10 13a5 5 0 0 0 7 .1l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.1l-3 3a5 5 0 0 0 7 7l2-2",
  clipboard: "M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 2h6v5H9z",
  folder: "M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20",
  calculator: "M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm2 5h8m-8 4h.1m3.9 0h.1m3.9 0h.1M8 15h.1m3.9 0h.1m3.9 0v3M8 18h.1m3.9 0h.1",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  plus: "M5 12h14M12 5v14",
  play: "M7 4v16l13-8z",
  github: "M12 .5a11.8 11.8 0 0 0-3.73 23c.59.1.81-.26.81-.58v-2.2c-3.3.72-4-1.4-4-1.4-.54-1.38-1.32-1.74-1.32-1.74-1.08-.74.08-.72.08-.72 1.2.08 1.82 1.22 1.82 1.22 1.06 1.81 2.78 1.29 3.46.99.1-.77.41-1.29.75-1.59-2.63-.3-5.4-1.32-5.4-5.88 0-1.3.46-2.36 1.22-3.19-.12-.3-.53-1.51.12-3.15 0 0 1-.32 3.28 1.22a11.4 11.4 0 0 1 5.96 0c2.27-1.54 3.27-1.22 3.27-1.22.65 1.64.24 2.85.12 3.15.77.83 1.23 1.89 1.23 3.19 0 4.57-2.77 5.57-5.41 5.86.43.37.8 1.09.8 2.2v3.26c0 .32.22.69.82.58A11.8 11.8 0 0 0 12 .5Z"
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  const solid = name === "github" || name === "play";
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
      fill={solid ? "currentColor" : "none"} stroke={solid ? "none" : "currentColor"}
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
