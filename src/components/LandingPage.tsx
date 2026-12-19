import { ArrowRight, CheckCircle2, ClipboardList, Layers, Lock, Route, ShieldCheck, Sparkles, UploadCloud } from "lucide-react";
import { COMPLAINT_CATEGORIES, HERO_IMAGE, LAB_IMAGE, LIBRARY_IMAGE, WORKFLOW_ORDER } from "../constants";
import { CampusFixLogo } from "./ui/CampusFixLogo";

interface LandingPageProps {
  onOpenAuth: (mode: "login" | "register" | "admin") => void;
}

export function LandingPage({ onOpenAuth }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0F172A] flex flex-col">
      {/* Top Bar Contract: Brand — 4 nav links — Auth actions */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="focus:outline-none">
            <CampusFixLogo variant="dark" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#features" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#categories" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              Categories
            </a>
            <a href="#workflow" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="px-3.5 py-2 text-sm font-medium text-[#0B1F3A] hover:text-[#0D9488] transition-colors whitespace-nowrap shrink-0"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth("register")}
              className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#112D52] transition-colors whitespace-nowrap shrink-0"
            >
              Register
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="relative bg-[#071426] overflow-hidden">
          <div className="absolute inset-0">
            <img
              src={HERO_IMAGE}
              alt="Modern university campus quadrangle in crisp morning light"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#071426]/95 via-[#0B1F3A]/85 to-[#0B1F3A]/45" />
          </div>

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#5EEAD4] tracking-wide mb-4">
                Smart Campus Issue Reporting &amp; Resolution
              </p>
              <h1
                className="font-bold tracking-tight text-white leading-[1.08]"
                style={{ fontSize: "clamp(2.25rem, 4.4vw, 3.75rem)", textWrap: "balance" }}
              >
                Keep every classroom, lab, and hostel running smoothly.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
                Campus Fix connects students directly with facilities and IT teams. Submit issues with
                photos, track real-time resolution timelines, and manage department workloads in one
                accountable system.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onOpenAuth("register")}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0F766E] transition-colors whitespace-nowrap"
                >
                  Report an Issue
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/5 px-5 py-3 text-sm font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  See how it works
                </a>
              </div>
              <div className="mt-10 pt-8 border-t border-white/15 flex flex-wrap gap-x-8 gap-y-3 text-sm text-slate-300">
                <span>11 facility categories</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>6-stage resolution tracking</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Role-verified admin access</span>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-20 bg-[#FFFFFF] border-b border-slate-200/80">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-14">
              <h2 className="text-3xl font-bold tracking-tight text-[#0B1F3A]">
                How Campus Fix works
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Every issue receives a unique reference code and a transparent audit trail from
                initial submission to confirmed repair.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {[
                {
                  num: "01",
                  title: "Report with context",
                  desc: "Select a category, pinpoint the campus building or room, describe the problem, and attach an optional photo.",
                  icon: UploadCloud,
                },
                {
                  num: "02",
                  title: "Review & classify",
                  desc: "Optional AI assistance suggests a category, priority level, and brief summary so administrators can triage faster.",
                  icon: Sparkles,
                },
                {
                  num: "03",
                  title: "Assign to department",
                  desc: "Campus admins route the ticket to Electrical, Plumbing, IT, Housekeeping, Civil, or Hostel offices.",
                  icon: Route,
                },
                {
                  num: "04",
                  title: "Track to resolution",
                  desc: "Students follow live status updates, read administrator remarks, and add follow-up comments directly on the timeline.",
                  icon: CheckCircle2,
                },
              ].map((step) => (
                <div key={step.num} className="flex flex-col pt-5 border-t border-slate-200">
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-sm font-medium text-[#0D9488] tabular-nums">
                      {step.num}
                    </span>
                    <step.icon className="h-5 w-5 text-slate-400" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-[#0B1F3A]">{step.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Main Features — Asymmetric editorial split */}
        <section id="features" className="py-20 bg-[#F6F8FB]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight text-[#0B1F3A]">
                Built for accountability on both sides of campus operations
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Separate, role-protected workspaces keep student reporting simple while giving
                administrators the analytics and controls required to resolve bottlenecks.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                  <img
                    src={LAB_IMAGE}
                    alt="Bright modern university laboratory with glass partitions"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-7 flex-1 flex flex-col">
                  <h3 className="text-xl font-semibold text-[#0B1F3A]">
                    Student Reporting Portal
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Submit complaints in under a minute, upload issue photographs up to 5 MB, edit
                    or withdraw pending reports before review, and receive notifications whenever an
                    administrator posts a remark or status change.
                  </p>
                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-slate-100 text-sm text-slate-700">
                    <div className="flex items-start gap-2.5">
                      <ClipboardList className="h-4 w-4 text-[#0D9488] mt-0.5 shrink-0" />
                      <span>Personal complaint dashboard &amp; live progress timeline</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Lock className="h-4 w-4 text-[#0D9488] mt-0.5 shrink-0" />
                      <span>Private records — students only see their own reports</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <img
                    src={LIBRARY_IMAGE}
                    alt="Contemporary university library interior with reading tables"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-7 flex-1 flex flex-col">
                  <h3 className="text-xl font-semibold text-[#0B1F3A]">
                    Administrator Resolution Console
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Filter every campus submission by category, status, priority, or date. Assign
                    departments, record official remarks, monitor monthly complaint trends, and
                    export actionable operational views.
                  </p>
                  <div className="mt-6 space-y-3 pt-5 border-t border-slate-100 text-sm text-slate-700">
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-[#0D9488] mt-0.5 shrink-0" />
                      <span>Server-verified role checks — no public admin signup</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Layers className="h-4 w-4 text-[#0D9488] mt-0.5 shrink-0" />
                      <span>Category distribution, monthly trends &amp; department KPIs</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section id="categories" className="py-20 bg-white border-t border-slate-200/80">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="max-w-xl">
                <h2 className="text-3xl font-bold tracking-tight text-[#0B1F3A]">
                  Coverage across every campus facility
                </h2>
                <p className="mt-2 text-base text-slate-600">
                  Eleven structured categories route issues straight to the right maintenance office.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth("register")}
                className="text-sm font-semibold text-[#0D9488] hover:text-[#0F766E] transition-colors whitespace-nowrap self-start md:self-auto"
              >
                Start a complaint →
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 border-t border-l border-slate-200">
              {COMPLAINT_CATEGORIES.map((category, idx) => (
                <div
                  key={category}
                  className="border-r border-b border-slate-200 p-5 flex items-baseline justify-between gap-3 bg-white hover:bg-[#F6F8FB] transition-colors"
                >
                  <span className="text-sm font-semibold text-[#0B1F3A]">{category}</span>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                </div>
              ))}
              <div className="border-r border-b border-slate-200 p-5 bg-[#0B1F3A] text-white flex items-center justify-between">
                <span className="text-sm font-medium">All linked to live tracking</span>
              </div>
            </div>
          </div>
        </section>

        {/* Status Workflow */}
        <section id="workflow" className="py-20 bg-[#F6F8FB] border-t border-slate-200/80">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <h2 className="text-3xl font-bold tracking-tight text-[#0B1F3A]">
                Clear six-stage resolution workflow
              </h2>
              <p className="mt-2 text-base text-slate-600">
                Students can edit or withdraw reports while Submitted. Once under review,
                administrators control every status change and remark.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              {[...WORKFLOW_ORDER, "Rejected"].map((status, idx) => (
                <div
                  key={status}
                  className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between min-h-[112px]"
                >
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {status === "Rejected" ? "Closed" : `Stage ${idx + 1}`}
                  </span>
                  <span className="text-sm font-semibold text-[#0B1F3A] mt-3">{status}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="py-16 bg-[#0B1F3A] text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Ready to report or manage a campus issue?
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-300">
                Sign in with your student or administrator account to access live tracking and
                department dashboards.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth("register")}
                className="rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F766E] transition-colors whitespace-nowrap"
              >
                Create Student Account
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth("admin")}
                className="rounded-lg border border-white/25 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                Administrator Login
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#071426] text-slate-400 border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm">
          <CampusFixLogo variant="light" size="sm" />
          <p className="text-xs text-slate-400">
            Campus Fix · Smart Campus Issue Reporting &amp; Resolution System
          </p>
        </div>
      </footer>
    </div>
  );
}
