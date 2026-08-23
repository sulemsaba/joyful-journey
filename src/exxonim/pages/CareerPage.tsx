/**
 * Career Page - Exxonim Consult
 *
 * ══════════════════════════════════════════════════════════════
 * FASTAPI BACKEND ENDPOINTS USED BY THIS PAGE
 * ══════════════════════════════════════════════════════════════
 *
 * Page Content (via usePage hook → pageService):
 *   GET    /api/v1/pages/career               - Get career page content (public)
 *
 * Published Jobs (via getPublishedJobs → jobsService):
 *   GET    /api/v1/jobs                        - List published jobs (public)
 *   GET    /api/v1/jobs/{slug}                 - Get single job by slug (public)
 *
 * Job Application (inline modal):
 *   POST   /api/v1/jobs/{id}/apply             - Submit job application (multipart/form-data)
 *   Request: name (str, required), email (str, required), phone (str),
 *            cover_note (str), resume (File, required), academics (File), cover_letter (File)
 *   Response: { id: int, status: str, message: str }
 *
 * SEO (via useResolvedPageSeo hook → siteSettingsService):
 *   GET    /api/v1/site-settings/seo_defaults  - SEO default settings
 *
 * PostgreSQL Tables:
 *   pages - id, slug, content (JSONB with hero, focus_areas, status)
 *   jobs - id, slug, title, department, employment_type, location_mode,
 *          city, country, summary, description, requirements (JSONB),
 *          responsibilities (JSONB), is_published, published_at
 *   job_applications - id, job_id, name, email, phone, cover_note,
 *                      resume_url, academics_url, cover_letter_url, status
 *
 * See service files for full endpoint documentation:
 *   src/exxonim/services/jobsService.ts
 *   src/exxonim/services/pageService.ts
 *
 * ══════════════════════════════════════════════════════════════
 * ADMIN / UI INTEGRATION NOTES
 * ══════════════════════════════════════════════════════════════
 *
 * 1. HERO
 *    - No image asset: the hero is a CSS-only decorative brand-teal card
 *      (dot-grid + corner glows + concentric rings). `content.hero.banner_image`
 *      is unused - the render never references it.
 *
 * 2. JOB DATA (ApiCareerJob)
 *    - Fetched from `/api/public/jobs` via jobsService.
 *    - Required: title, department, employment_type, location_mode,
 *      city, country, summary, requirements[], responsibilities[].
 *    - Optional: compensation_label, experience_label, published_at, description.
 *    - Jobs are NEVER auto-filtered out - they stay visible even if only 1 exists.
 *    - When admin deletes a job (unpublishes), it disappears from the API response.
 *    - Compensation/salary is NOT displayed on the public career page.
 *
 * 3. DEPARTMENT PILLS
 *    - `department` = primary pill (e.g., "Accounting", "IT", "Compliance").
 *    - `employment_type` = secondary pill (e.g., "Full-time", "Part-time").
 *    - `experience_label` = tertiary pill if present.
 *
 * 4. SEARCH + FILTERS
 *    - Keyword search: filters by title, department, employment_type, summary.
 *    - Department dropdown: filters by department value from job data.
 *    - All jobs visible by default - filters only narrow the list.
 *    - "Clear" button resets all filters.
 *
 * 5. JOB CARDS - Single card container
 *    - All jobs are inside ONE large card with consistent rounded corners.
 *    - Each job is a row within the card, separated by dividers.
 *    - Three expand states: collapsed → preview → full details.
 *    - Collapsed: title, pills, location, posted date, "Apply Now".
 *    - Preview: adds summary, "Apply Now" + "Read More".
 *    - Full details: description, meta, responsibilities, requirements, actions.
 *    - NO salary/compensation displayed.
 *    - NO "72h+ posted" indicators - posted date only.
 *
 * 6. APPLY NOW MODAL (NOT the contact page)
 *    - "Apply Now" opens an application modal.
 *    - Close ONLY via X button (no backdrop click close).
 *    - Form fields: Full name*, Email*, Phone, Cover note (optional textarea or file upload).
 *    - File uploads: CV/Resume*, Academic certificates (optional).
 *    - On submit: POST /api/public/jobs/{id}/apply
 *    - z-index above footer to prevent overlap.
 *
 * 7. EMPTY STATE
 *    - When no jobs at all: "No positions available" with CTA to contact.
 *    - When filters match nothing: "No positions found" with "View All" button.
 *
 * 8. SHARE FUNCTIONALITY
 *    - Social share buttons on the hero banner (X, LinkedIn, WhatsApp, Copy Link).
 *    - Per-job share button in full details mode.
 *
 * 9. PAGINATION
 *    - Configurable page size (10, 25, 50).
 *    - Page numbers + prev/next navigation.
 *
 * 10. MOBILE-FIRST DESIGN
 *    - Designed for mobile first, then enhanced for desktop.
 *    - Most visitors use mobile devices.
 */

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Home, Sparkles } from "lucide-react";
import { Breadcrumb } from "@/exxonim/components/Breadcrumb";
import { UnifiedCtaSection } from "@/exxonim/components/UnifiedCtaSection";
import { NewsletterForm } from "@/exxonim/components/NewsletterForm";
import { routes } from "@/exxonim/routes";
import { usePage } from "@/exxonim/hooks/usePage";
import { useResolvedPageSeo } from "@/exxonim/hooks/useResolvedSeo";
import { getPublishedJobs, applyToJob } from "@/exxonim/services/jobsService";
import { fetchWithPublicSnapshotFallback } from "@/exxonim/services/staticFallbackService";
import type { ApiCareerJob, CareerPageContent } from "@/exxonim/types";
import { StructuredData } from "@/exxonim/components/StructuredData";
import { Button } from "@/exxonim/components/primitives/Button";
import { SocialShareButtons } from "@/exxonim/components/career/SocialShareButtons";
import { CareerCTABanner } from "@/exxonim/components/career/CareerCTABanner";
import { FileUploadZone } from "@/exxonim/components/career/FileUploadZone";
import { ApplyModal } from "@/exxonim/components/career/ApplyModal";

/* ── Constants ── */
const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_FILE_TYPES = ".pdf,.jpg,.jpeg,.png,.webp";
const ACCEPTED_EXTS = ["pdf", "jpg", "jpeg", "png", "webp"];

/* ── Helpers ── */
function uniqueSorted(values: string[]) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) =>
    a.localeCompare(b)
  );
}

function formatJobLocation(city: string, country: string, mode: string) {
  const label = [city, country].filter(Boolean).join(", ");
  return label || mode.replace(/-/g, " ");
}

function formatJobDate(date: string) {
  if (!date) return "";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

/* ══════════════════════════════════════════════════════════════
   SOCIAL SHARE BUTTONS (Hero - dark bg)
   MAIN COMPONENT
   ══════════════════════════════════════════════════════════════ */
export function CareerPage() {
  const { data: page } = usePage<CareerPageContent>("career");
  const jobsQuery = useQuery({
    queryKey: ["career-jobs"],
    // Blog-model fallback: live API → static /snapshot/jobs/jobs.json (real
    // published jobs, backend-generated). Never fabricated placeholders.
    queryFn: () => fetchWithPublicSnapshotFallback(getPublishedJobs, "jobs", "jobs"),
    staleTime: 1000 * 60 * 30,
    retry: 1,
  });
  useResolvedPageSeo(page, routes.career);

  const content = page?.content;
  // Only ever render REAL openings. We never seed fabricated demo jobs - a
  // visitor must never see (or apply to) a role that doesn't exist. While the
  // query is pending we show a loading state; on empty/error, an honest
  // "no positions" state.
  const allJobs = jobsQuery.data ?? [];

  /* ── State ── */
  const [activeTab, setActiveTab] = useState("all");
  const [keyword, setKeyword] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("All Departments");
  const [expandedJob, setExpandedJob] = useState<string | null>(null);
  const [expandedFullJob, setExpandedFullJob] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [showDeptDropdown, setShowDeptDropdown] = useState(false);
  const [applyJob, setApplyJob] = useState<ApiCareerJob | null>(null);
  const [shareStatus, setShareStatus] = useState<Record<string, 'idle' | 'success' | 'error'>>({});

  /* ── Department tabs from job data ── */
  const departmentTabs = useMemo<Array<{ key: string; label: string; deptName?: string }>>(() => {
    const depts = uniqueSorted(allJobs.map((j) => j.department));
    return [
      { key: "all", label: "All Jobs" },
      ...depts.map((d) => ({ key: d.toLowerCase().replace(/\s+/g, "-"), label: d, deptName: d })),
    ];
  }, [allJobs]);

  /* ── Department list for dropdown ── */
  const departments = useMemo(
    () => ["All Departments", ...uniqueSorted(allJobs.map((j) => j.department))],
    [allJobs]
  );

  /* ── Filtered Jobs ── */
  const filteredJobs = useMemo(() => {
    let result = [...allJobs];
    if (activeTab !== "all") {
      const tab = departmentTabs.find((t) => t.key === activeTab);
      if (tab?.deptName) result = result.filter((j) => j.department === tab.deptName);
    }
    if (keyword.trim()) {
      const kw = keyword.toLowerCase();
      result = result.filter(
        (j) =>
          (j.title?.toLowerCase().includes(kw) ?? false) ||
          (j.department?.toLowerCase().includes(kw) ?? false) ||
          (j.employment_type?.toLowerCase().includes(kw) ?? false) ||
          (j.summary?.toLowerCase().includes(kw) ?? false)
      );
    }
    if (selectedDepartment !== "All Departments") {
      result = result.filter((j) => j.department === selectedDepartment);
    }
    return result;
  }, [activeTab, keyword, selectedDepartment, departmentTabs, allJobs]);

  /* ── Pagination ── */
  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedJobs = filteredJobs.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  /* Clamp the active page if the result set shrank (a filter change or a data
     refetch) so we never render an out-of-range empty slice. */
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  /* ── Handlers ── */
  const resetExpansion = useCallback(() => {
    setExpandedJob(null);
    setExpandedFullJob(null);
  }, []);
  const resetAndGoToPage1 = useCallback(() => {
    setCurrentPage(1);
    resetExpansion();
  }, [resetExpansion]);

  const handleTabChange = useCallback(
    (tab: string) => {
      setActiveTab(tab);
      resetAndGoToPage1();
    },
    [resetAndGoToPage1]
  );
  const handleKeywordChange = useCallback((val: string) => {
    setKeyword(val);
    setCurrentPage(1);
  }, []);
  const handleDepartmentSelect = useCallback(
    (dept: string) => {
      setSelectedDepartment(dept);
      setShowDeptDropdown(false);
      resetAndGoToPage1();
    },
    [resetAndGoToPage1]
  );
  const handlePageSizeChange = useCallback((size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  }, []);
  const clearFilters = useCallback(() => {
    setSelectedDepartment("All Departments");
    setKeyword("");
    setActiveTab("all");
    setCurrentPage(1);
    resetExpansion();
  }, [resetExpansion]);

  const hasActiveFilters =
    selectedDepartment !== "All Departments" || Boolean(keyword.trim()) || activeTab !== "all";

  const openApplyModal = useCallback((job: ApiCareerJob) => {
    setApplyJob(job);
  }, []);

  const closeApplyModal = useCallback(() => {
    setApplyJob(null);
  }, []);

  if (!content) return null;

  return (
    <div className="min-h-screen overflow-x-hidden" data-reveal onClick={() => setShowDeptDropdown(false)}>
            <StructuredData heroTitle={content.hero.title} heroDescription={content.hero.description} breadcrumbs={[{ name: 'Careers', path: routes.career }]} pageType="CollectionPage" />
            {/* ── Breadcrumb ── */}
            <div className="max-w-[1240px] px-4 sm:px-6 lg:px-8 mx-auto pt-4">
              <Breadcrumb items={[{ label: "Home", href: routes.home, icon: Home }, { label: "Career" }]} />
            </div>

            {/* ═══ 1. HERO ═══
             * CSS-only decorative brand-teal card (no image asset).
             * `content.hero.banner_image` is intentionally not rendered.
             */}
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-4">
              <div className="relative w-full h-[220px] sm:h-[250px] md:h-[280px] rounded-2xl overflow-hidden bg-[linear-gradient(120deg,#0b4b51_0%,#0f5c63_52%,#083a3f_100%)]">
                {/* Decorative brand-teal card. There is no uploaded/CMS banner
                    image for this page, so the hero is always this textured card:
                    a dot-grid, two layered corner glows and concentric rings give
                    the space depth without any external asset. */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                    <div
                      className="absolute inset-0 opacity-[0.07]"
                      style={{
                        backgroundImage:
                          "radial-gradient(circle at center, #ffffff 1px, transparent 1.5px)",
                        backgroundSize: "22px 22px",
                      }}
                    />
                    <div className="absolute -right-16 -top-28 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
                    <div className="absolute -left-12 -bottom-28 h-72 w-72 rounded-full bg-accent/25 blur-3xl" />
                    <svg
                      className="absolute -right-6 top-1/2 h-[340px] w-[340px] -translate-y-1/2 text-white/[0.06]"
                      viewBox="0 0 200 200"
                      fill="none"
                    >
                      <circle cx="100" cy="100" r="94" stroke="currentColor" strokeWidth="1" />
                      <circle cx="100" cy="100" r="70" stroke="currentColor" strokeWidth="1" />
                      <circle cx="100" cy="100" r="46" stroke="currentColor" strokeWidth="1" />
                      <circle cx="100" cy="100" r="22" stroke="currentColor" strokeWidth="1" />
                    </svg>
                  </div>
                <div className="relative z-10 flex items-center h-full px-5 sm:px-8">
                  <div className="flex items-center gap-4 sm:gap-5 flex-1">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-2xs sm:text-xs font-medium text-white/90 backdrop-blur-sm mb-2.5">
                        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M20 7h-3V5a2 2 0 00-2-2H9a2 2 0 00-2 2v2H4a2 2 0 00-2 2v9a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2zM9 5h6v2H9z" /></svg>
                        Careers
                      </span>
                      <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white tracking-tight mb-1.5">
                        Exxonim Consult
                      </h1>
                      <p className="text-xs sm:text-sm text-white/80 leading-snug max-w-md">
                        {content.hero.description}
                      </p>
                      <div className="flex items-center gap-2 mt-3 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-2xs sm:text-xs text-white/80 backdrop-blur-sm">
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}><path d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          {allJobs.length} Open {allJobs.length === 1 ? "Role" : "Roles"}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-2xs sm:text-xs text-white/80 backdrop-blur-sm">
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}><path d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" /><path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          Tanzania
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="ml-auto flex items-center gap-3">
                    <SocialShareButtons />
                    <Button
                      size="standard"
                      variant="inverseOutline"
                      href={routes.about}
                      className="hidden md:inline-flex"
                    >
                      About Exxonim
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* ═══ 2. DEPARTMENT TABS ═══ */}
            {allJobs.length > 0 && (
              <div className="bg-surface-elevated border-b border-border-soft mt-6 relative">
                <div className="mx-auto max-w-5xl px-2 sm:px-6 lg:px-8 relative">
                  {/* Fade indicators for scroll */}
                  <div className="absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-surface-elevated to-transparent z-10 pointer-events-none sm:hidden" />
                  <div className="absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-surface-elevated to-transparent z-10 pointer-events-none sm:hidden" />
                  <div className="flex items-center overflow-x-auto -mx-1 py-0" style={{ WebkitOverflowScrolling: "touch", scrollbarWidth: "none" }}>
                    <style>{`[style*="scrollbar-width:none"]::-webkit-scrollbar{display:none}`}</style>
                    {departmentTabs.map((tab) => {
                      const isActive = activeTab === tab.key;
                      return (
                        <button
                          key={tab.key}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTabChange(tab.key);
                          }}
                          className={`relative flex items-center gap-2 px-3 sm:px-4 py-3 text-sm sm:text-sm font-medium whitespace-nowrap transition-colors shrink-0 ${
                            isActive
                              ? "text-text"
                              : "text-text-muted/40 hover:text-text"
                          }`}
                        >
                          <span>{tab.label}</span>
                          {isActive && (
                            <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-accent" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ═══ 3. SEARCH CARD ═══ */}
            <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 mt-6">
              <div className="bg-surface-elevated rounded-2xl p-3 sm:p-5 border border-border-soft">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="flex-1 relative">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
                    </svg>
                    <input
                      type="text"
                      placeholder="Search jobs..."
                      value={keyword}
                      onChange={(e) => handleKeywordChange(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 sm:py-2.5 rounded-full border border-border-soft bg-surface text-sm
                                 text-text placeholder:text-text-soft focus:outline-none
                                 focus:ring-2 focus:ring-accent/20 focus:border-accent/40 transition-colors"
                    />
                  </div>
                  <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setShowDeptDropdown(!showDeptDropdown)}
                      aria-haspopup="listbox"
                      aria-expanded={showDeptDropdown}
                      aria-label="Filter by department"
                      className="flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-full border border-border-soft bg-surface text-xs sm:text-sm text-text hover:border-accent/30 transition-colors"
                    >
                      <span className="truncate max-w-[5rem] sm:max-w-none">
                        {selectedDepartment === "All Departments" ? "Dept" : selectedDepartment}
                      </span>
                      <svg className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-text-muted shrink-0 transition-transform ${showDeptDropdown ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                      </svg>
                    </button>
                    {showDeptDropdown && (
                      <div className="absolute top-full right-0 mt-1 bg-surface-elevated rounded-lg border border-border-soft z-50 max-h-60 overflow-y-auto min-w-[10rem]">
                        {departments.map((dept) => (
                          <button
                            key={dept}
                            onClick={() => handleDepartmentSelect(dept)}
                            className={`w-full text-left px-4 py-2.5 text-sm hover:bg-accent-soft transition-colors ${
                              selectedDepartment === dept ? "text-accent font-medium" : "text-text"
                            }`}
                          >
                            {dept}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button
                    size="standard"
                    variant="primary"
                    onClick={() => resetAndGoToPage1()}
                    className="shrink-0"
                  >
                    <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
                    <span className="hidden sm:inline">Find Jobs</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* ═══ 4. FILTER BAR ═══ */}
            {hasActiveFilters && (
              <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 mt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-text-muted">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 01-.659 1.591l-5.432 5.432a2.25 2.25 0 00-.659 1.591v2.927a2.25 2.25 0 01-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 00-.659-1.591L3.659 7.409A2.25 2.25 0 013 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0112 3z" /></svg>
                    <span>Filters</span>
                  </div>
                  {activeTab !== "all" && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-accent-soft text-xs font-medium text-accent">
                      {departmentTabs.find((t) => t.key === activeTab)?.label}
                    </span>
                  )}
                  {selectedDepartment !== "All Departments" && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-accent-soft text-xs font-medium text-accent">
                      {selectedDepartment}
                    </span>
                  )}
                  {keyword.trim() && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-accent-soft text-xs font-medium text-accent">
                      &ldquo;{keyword.trim()}&rdquo;
                    </span>
                  )}
                  <button
                    onClick={clearFilters}
                    className="text-xs font-medium text-accent hover:underline ml-1"
                  >
                    Clear all
                  </button>
                </div>
              </div>
            )}

            {/* ═══ 5. JOB LISTINGS - ONE HUGE CARD ═══ */}
            <div id="openings" className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 mt-6 mb-12 scroll-mt-24">
                {jobsQuery.isPending ? (
                  /* ── Loading State (never fabricated jobs) ── */
                  <div className="bg-surface-elevated rounded-2xl border border-border-soft p-10 sm:p-16 text-center">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-accent-soft mb-4">
                      <div className="w-6 h-6 rounded-full border-2 border-text-muted/30 border-t-text-muted animate-spin" aria-hidden="true" />
                    </div>
                    <p className="text-sm text-text-muted">Loading open positions…</p>
                  </div>
                ) : filteredJobs.length > 0 ? (
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-sm text-text-muted">
                        <span className="font-semibold text-text">{filteredJobs.length}</span>{" "}
                        Position{filteredJobs.length !== 1 ? "s" : ""} Found
                      </p>
                    </div>

                    {/* Single big card wrapping all jobs */}
                    <div className="bg-surface-elevated rounded-2xl border border-border-soft overflow-hidden">
                      {paginatedJobs.map((job, index) => {
                        const isPreview = expandedJob === String(job.id);
                        const isFullExpanded = expandedFullJob === String(job.id);
                        const isExpanded = isPreview || isFullExpanded;
                        const locationLabel = formatJobLocation(job.city, job.country, job.location_mode);
                        const postedDate = job.published_at ? formatJobDate(job.published_at) : "";
                        const isLast = index === paginatedJobs.length - 1;
                        const toggleRow = () => {
                          if (isFullExpanded) { setExpandedFullJob(null); setExpandedJob(null); }
                          else if (isPreview) { setExpandedJob(null); }
                          else { setExpandedJob(String(job.id)); setExpandedFullJob(null); }
                        };

                        return (
                          <div
                            key={job.id}
                            className={`${isExpanded ? "bg-accent/[0.02]" : ""} ${
                              !isLast ? "border-b border-border-soft" : ""
                            }`}
                          >
                            {/* ─── COLLAPSED ROW ─── */}
                            <div
                              role="button"
                              tabIndex={0}
                              aria-expanded={isExpanded}
                              aria-label={`${job.title} - ${isExpanded ? "collapse" : "expand"} details`}
                              className="flex items-start gap-3.5 px-4 sm:px-7 py-4 sm:py-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-inset"
                              onClick={toggleRow}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleRow(); }
                              }}
                            >
                              {/* Chevron */}
                              <div className="shrink-0 mt-1">
                                {isExpanded ? (
                                  <svg className="w-5 h-5 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg>
                                ) : (
                                  <svg className="w-5 h-5 text-text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>
                                )}
                              </div>

                              {/* Content + Actions */}
                              <div className="flex-1 min-w-0">
                                {/* Title row */}
                                <div className="mb-1">
                                  <span className="text-base sm:text-lg font-semibold text-text leading-tight">
                                    {job.title}
                                  </span>
                                </div>

                                {/* Pills - separate row for clean wrapping */}
                                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                                  <span className="inline-flex items-center px-2 py-0.5 text-2xs sm:text-2xs font-medium rounded-full bg-accent-soft text-accent border border-accent/20">
                                    {job.department}
                                  </span>
                                  <span className="inline-flex items-center px-2 py-0.5 text-2xs sm:text-2xs font-medium rounded-full border border-border-soft text-text-muted">
                                    {job.employment_type}
                                  </span>
                                  {job.experience_label && (
                                    <span className="inline-flex items-center px-2 py-0.5 text-2xs sm:text-2xs font-medium rounded-full border border-border-soft text-text-muted">
                                      {job.experience_label}
                                    </span>
                                  )}
                                </div>

                                {/* Meta + Apply - side by side on all sizes */}
                                <div className="flex items-center justify-between gap-3 flex-wrap">
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    {postedDate && (
                                      <span className="text-2xs sm:text-xs text-text-muted">
                                        Posted {postedDate}
                                      </span>
                                    )}
                                    <span className="inline-flex items-center gap-1 text-2xs sm:text-xs text-text-muted">
                                      <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" /><path d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" /></svg>
                                      {locationLabel}
                                    </span>
                                  </div>

                                  {!isExpanded && (
                                    <Button
                                      size="standard"
                                      variant="primary"
                                      onClick={(e) => { e.stopPropagation(); openApplyModal(job); }}
                                      className="shrink-0"
                                    >
                                      Apply Now
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* ─── PREVIEW MODE ─── */}
                            {isPreview && !isFullExpanded && (
                              <div className="border-t border-border-soft">
                                <div className="px-4 sm:px-7 py-4 sm:py-5 pl-12 sm:pl-[3.25rem]">
                                  <p className="text-sm text-text-muted leading-relaxed mb-5">
                                    {job.summary || job.description}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                                    <Button
                                      size="standard"
                                      variant="primary"
                                      onClick={(e) => { e.stopPropagation(); openApplyModal(job); }}
                                    >
                                      Apply Now
                                    </Button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setExpandedFullJob(String(job.id));
                                      }}
                                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-accent hover:underline"
                                    >
                                      Read More
                                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* ─── FULL DETAILS MODE ─── */}
                            {isFullExpanded && (
                              <div className="border-t border-border-soft">
                                <div className="px-4 sm:px-7 py-5 sm:py-7 pl-12 sm:pl-[3.25rem]">
                                  {/* Description */}
                                  {job.description && (
                                    <p className="text-sm text-text-muted leading-relaxed mb-6 border-l-2 border-accent/20 pl-4">
                                      {job.description}
                                    </p>
                                  )}

                                  {/* Meta grid */}
                                  <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-6 p-3 sm:p-4 rounded-xl bg-surface-soft/50">
                                    <div>
                                      <span className="text-2xs sm:text-2xs uppercase tracking-wider text-text-muted font-medium block mb-0.5">Location</span>
                                      <span className="text-xs sm:text-sm text-text font-medium">{locationLabel}</span>
                                    </div>
                                    <div>
                                      <span className="text-2xs sm:text-2xs uppercase tracking-wider text-text-muted font-medium block mb-0.5">Department</span>
                                      <span className="text-xs sm:text-sm text-text font-medium">{job.department}</span>
                                    </div>
                                    <div>
                                      <span className="text-2xs sm:text-2xs uppercase tracking-wider text-text-muted font-medium block mb-0.5">Type</span>
                                      <span className="text-xs sm:text-sm text-text font-medium">{job.employment_type}</span>
                                    </div>
                                  </div>

                                  {/* Responsibilities */}
                                  {job.responsibilities?.length > 0 && (
                                    <div className="mb-6">
                                      <h4 className="text-sm font-semibold text-text mb-3 flex items-center gap-2">
                                        <div className="w-7 h-7 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
                                          <svg className="w-4 h-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" /></svg>
                                        </div>
                                        Responsibilities
                                      </h4>
                                      <ul className="space-y-2.5">
                                        {job.responsibilities.map((r, i) => (
                                          <li key={i} className="flex items-start gap-3">
                                            <span className="w-6 h-6 rounded-full bg-accent/10 text-accent text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                                              {i + 1}
                                            </span>
                                            <span className="text-sm text-text-muted leading-relaxed">{r}</span>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                  {/* Requirements */}
                                  {job.requirements?.length > 0 && (
                                    <div className="mb-6">
                                      <h4 className="text-sm font-semibold text-text mb-3 flex items-center gap-2">
                                        <div className="w-7 h-7 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
                                          <svg className="w-4 h-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" /></svg>
                                        </div>
                                        Requirements
                                      </h4>
                                      <ul className="space-y-2.5">
                                        {job.requirements.map((r, i) => (
                                          <li key={i} className="flex items-start gap-3">
                                            <span className="w-6 h-6 rounded-full bg-accent/10 text-accent text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                                              {i + 1}
                                            </span>
                                            <span className="text-sm text-text-muted leading-relaxed">{r}</span>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                  {/* Action buttons */}
                                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
                                    <Button
                                      size="standard"
                                      variant="primary"
                                      onClick={(e) => { e.stopPropagation(); openApplyModal(job); }}
                                    >
                                      Apply Now
                                    </Button>
                                    <Button
                                      size="standard"
                                      variant="secondary"
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        try {
                                          if (navigator.share) {
                                            await navigator.share({
                                              title: `${job.title} | Exxonim Consult`,
                                              text: `Check out this role: ${job.title} | Exxonim Consult`,
                                              url: window.location.href,
                                            });
                                          } else {
                                            await navigator.clipboard.writeText(window.location.href);
                                          }
                                          setShareStatus(prev => ({ ...prev, [job.id]: 'success' }));
                                          setTimeout(() => {
                                            setShareStatus(prev => ({ ...prev, [job.id]: 'idle' }));
                                          }, 3000);
                                        } catch {
                                          setShareStatus(prev => ({ ...prev, [job.id]: 'error' }));
                                          setTimeout(() => {
                                            setShareStatus(prev => ({ ...prev, [job.id]: 'idle' }));
                                          }, 3000);
                                        }
                                      }}
                                    >
                                      {shareStatus[job.id] === 'success' ? (
                                        <>
                                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
                                          Copied!
                                        </>
                                      ) : shareStatus[job.id] === 'error' ? (
                                        <>
                                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
                                          Failed
                                        </>
                                      ) : (
                                        <>
                                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" /></svg>
                                          Share
                                        </>
                                      )}
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* ═══ PAGINATION ═══ */}
                    {totalPages > 1 && (
                      <div className="flex flex-col gap-3 mt-6 pt-4 border-t border-border-soft">
                        {/* Top row: count + page size */}
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs sm:text-sm text-text-muted">
                            {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredJobs.length)} of {filteredJobs.length}
                          </span>
                          <div className="flex items-center gap-2 text-xs sm:text-sm text-text-muted">
                            <span>Per page:</span>
                            <select
                              value={pageSize}
                              onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                              className="px-2 py-1 text-xs sm:text-sm rounded border border-border-soft bg-surface text-text focus:outline-none focus:ring-1 focus:ring-accent/20"
                            >
                              {PAGE_SIZE_OPTIONS.map((size) => (
                                <option key={size} value={size}>{size}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                        {/* Bottom row: prev / page numbers / next */}
                        <div className="flex items-center justify-center gap-1 overflow-x-auto">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="rounded-lg shrink-0"
                          >
                            <svg className="w-4 h-4 text-text" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
                          </Button>
                          {Array.from({ length: totalPages }, (_, i) => i + 1)
                            .filter((p) => {
                              /* Show first, last, current ±1; hide the rest as "…" */
                              if (totalPages <= 5) return true;
                              if (p === 1 || p === totalPages) return true;
                              if (Math.abs(p - currentPage) <= 1) return true;
                              return false;
                            })
                            .reduce<(number | "ellipsis")[]>((acc, p, i, arr) => {
                              if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push("ellipsis");
                              acc.push(p);
                              return acc;
                            }, [])
                            .map((item, i) =>
                              item === "ellipsis" ? (
                                <span key={`ellipsis-${i}`} className="w-8 h-8 flex items-center justify-center text-text-muted text-sm">…</span>
                              ) : (
                                <Button
                                  key={item}
                                  size="icon"
                                  variant={currentPage === item ? "primary" : "ghost"}
                                  onClick={() => setCurrentPage(item)}
                                  className="text-sm font-medium rounded-lg shrink-0"
                                >
                                  {item}
                                </Button>
                              )
                            )}
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className="rounded-lg shrink-0"
                          >
                            <svg className="w-4 h-4 text-text" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* ── Empty State ── */
                  <div className="bg-surface-elevated rounded-2xl border border-border-soft p-10 sm:p-16 text-center">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-accent-soft mb-5">
                      <svg className="w-8 h-8 text-text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
                    </div>
                    <h3 className="text-xl font-bold text-text mb-2">
                      {hasActiveFilters ? "No positions found" : "No positions available"}
                    </h3>
                    <p className="text-sm text-text-muted max-w-md mx-auto mb-6 leading-relaxed">
                      {hasActiveFilters
                        ? "We couldn't find any positions matching your criteria. Try adjusting your filters or search terms."
                        : "There are no open positions at the moment. New roles are posted regularly - check back soon or reach out to express your interest."}
                    </p>
                    {hasActiveFilters ? (
                      <Button
                        size="standard"
                        variant="primary"
                        onClick={clearFilters}
                      >
                        View All Positions
                      </Button>
                    ) : (
                      <Button
                        size="standard"
                        variant="primary"
                        href={routes.contact}
                      >
                        Contact Exxonim
                      </Button>
                    )}
                  </div>
                )}
            </div>

            {/* ── Newsletter Card ── */}
            <UnifiedCtaSection
              eyebrow={{ icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />, text: "Job Alerts" }}
              heading="Never miss a new role"
              description="Subscribe to get notified when Exxonim publishes new career opportunities. No spam - just job alerts that matter."
            >
              <NewsletterForm source="career" />
            </UnifiedCtaSection>

            {/* ── CTA Banner ── */}
            {content.status?.primary && content.status?.secondary && (
              <CareerCTABanner primary={content.status.primary} secondary={content.status.secondary} />
            )}

            {/* ── Apply Modal ── */}
            {applyJob && <ApplyModal job={applyJob} onClose={closeApplyModal} />}
          </div>
  );
}
