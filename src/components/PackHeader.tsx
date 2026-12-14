import type { Pack } from "../types/pack";

interface PackHeaderProps {
  pack: Pack;
}

function FileIcon({ isFolder }: { isFolder: boolean }) {
  if (isFolder) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500"
      >
        <path
          d="M2 4.25C2 3.56 2.56 3 3.25 3h2.88c.33 0 .65.13.88.37l.74.76c.24.24.55.37.88.37h4.12c.69 0 1.25.56 1.25 1.25v6c0 .69-.56 1.25-1.25 1.25h-9.5C2.56 13 2 12.44 2 11.75v-7.5Z"
          stroke="currentColor"
          strokeWidth="1.25"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500"
    >
      <path
        d="M4 2.5h5.25L12.5 5.75V13a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M9 2.5V6h3.5"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PackHeader({ pack }: PackHeaderProps) {
  return (
    <header className="space-y-6">
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 font-mono text-xs text-zinc-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span>kit/{pack.slug}</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
          {pack.title}
        </h1>

        <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
          {pack.subtitle}
        </p>
      </div>

      <section
        aria-label="Kit contents"
        className="overflow-hidden rounded-lg border border-zinc-800/90 bg-zinc-900/50"
      >
        <div className="flex items-center justify-between border-b border-zinc-800/80 bg-zinc-900/80 px-4 py-2.5">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            What&apos;s inside
          </span>
          <span className="font-mono text-[11px] text-zinc-500">
            {pack.fileList.length} items
          </span>
        </div>

        <ul className="divide-y divide-zinc-800/60">
          {pack.fileList.map((file) => {
            const isFolder = file.name.trim().endsWith("/");
            return (
              <li
                key={file.name}
                className="flex items-start gap-3 px-4 py-3 text-sm"
              >
                <FileIcon isFolder={isFolder} />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-mono text-xs font-medium text-zinc-100 sm:text-[13px]">
                    {file.name}
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-400 sm:text-[13px]">
                    {file.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </header>
  );
}
