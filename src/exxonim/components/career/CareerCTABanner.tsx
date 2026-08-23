import { Button } from "@/exxonim/components/primitives/Button";

function CareerCTABanner({
  primary,
  secondary,
}: {
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
}) {
  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 pb-12">
      <div className="relative rounded-2xl overflow-hidden flex items-center px-6 sm:px-8 py-6 sm:py-8">
        <div className="absolute inset-0 bg-gradient-to-r from-accent/[0.10] via-accent/[0.05] to-transparent" />
        <div className="absolute inset-0 bg-surface-elevated" style={{ zIndex: -1 }} />
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6 w-full">
          <div className="flex-1 min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-text mb-1">
              Don&rsquo;t see the right role?
            </h2>
            <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
              We keep an open pipeline for talented people who share our standards.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Button
              size="standard"
              variant="primary"
              href={primary.href}
            >
              {primary.label}
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
            </Button>
            <Button
              size="standard"
              variant="outline"
              href={secondary.href}
            >
              {secondary.label}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { CareerCTABanner };
