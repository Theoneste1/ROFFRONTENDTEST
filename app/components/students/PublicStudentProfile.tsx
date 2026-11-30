"use client";

/**
 * A student's public profile (owner 2026-11-29): four sections — Profile, Academic, Achievements, History — as tabs on
 * every screen size. What the viewer may not see arrives as null from the server; it is shown as "Not shared", never
 * guessed. Used for another student's profile and for the student's own "how others see me" preview.
 */
import { useState, type ReactNode } from "react";
import { Award, BookOpen, EyeOff, History, Medal, School, Sparkles, Trophy, User } from "lucide-react";
import { KIND_LABEL, initials, type ProfileItem, type PublicProfile } from "@/lib/api/student-profiles";

type Tab = "profile" | "academic" | "achievements" | "history";
const TABS: ReadonlyArray<{ id: Tab; label: string; icon: typeof User }> = [
  { id: "profile", label: "Profile", icon: User },
  { id: "academic", label: "Academic", icon: School },
  { id: "achievements", label: "Achievements", icon: Trophy },
  { id: "history", label: "History", icon: History },
];

function NotShared({ what }: { what: string }) {
  return (
    <p className="flex items-center gap-2 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-3 text-sm text-gray-600" data-testid="not-shared">
      <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" /> {what} is not shared.
    </p>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-6 text-center text-sm text-gray-600">{text}</p>;
}

function ItemCard({ item }: { item: ProfileItem }) {
  const Icon = item.kind === "AWARD" ? Medal : item.kind === "TEAM_SELECTION" ? Sparkles : item.kind === "QUALIFICATION" ? Award : BookOpen;
  return (
    <li className="flex gap-3 rounded-2xl border border-[#00428C]/15 bg-white p-4 shadow-sm" data-testid="profile-item">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#00428C]/10 text-[#00428C]"><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="font-semibold text-gray-900">{item.title}</p>
        <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-[#00428C]">
          {KIND_LABEL[item.kind]} · {item.year}{item.programme ? ` · ${item.programme}` : ""}
        </p>
        {item.description && <p className="mt-1 text-sm text-gray-700">{item.description}</p>}
      </div>
    </li>
  );
}

export default function PublicStudentProfile({ data, banner }: { data: PublicProfile; banner?: ReactNode }) {
  const [tab, setTab] = useState<Tab>("profile");
  const p = data.profile;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5" data-testid="public-profile">
      {banner}
      <section className="overflow-hidden rounded-3xl bg-white shadow-sm">
        <div className="h-24 bg-gradient-to-r from-[#00428C] to-[#1f6fd1] sm:h-28" aria-hidden="true" />
        <div className="-mt-12 flex flex-col items-center gap-3 px-5 pb-6 text-center sm:-mt-14 sm:flex-row sm:items-end sm:gap-5 sm:text-left">
          {p.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.avatarUrl} alt="" className="h-24 w-24 rounded-full border-4 border-white object-cover shadow sm:h-28 sm:w-28" />
          ) : (
            <span className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-[#00428C] text-2xl font-bold text-white shadow sm:h-28 sm:w-28" aria-hidden="true">
              {initials(p.displayName)}
            </span>
          )}
          <div className="min-w-0 pb-1 sm:pt-16">
            <h1 className="text-xl font-bold text-gray-900 sm:text-2xl" data-testid="profile-name">{p.displayName}</h1>
            <p className="text-sm text-gray-600">@{p.username}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#00428C]/10 px-3 py-1 text-xs font-semibold text-[#00428C]">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" /> {p.status}
            </span>
          </div>
        </div>
      </section>

      <div role="tablist" aria-label="Profile sections" className="grid grid-cols-4 gap-1 rounded-2xl bg-white p-1 shadow-sm">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} data-testid={`tab-${t.id}`}
            className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold sm:flex-row sm:justify-center sm:text-sm ${tab === t.id ? "bg-[#00428C] text-white" : "text-gray-700 hover:bg-gray-50"}`}>
            <t.icon className="h-4 w-4" aria-hidden="true" /> {t.label}
          </button>
        ))}
      </div>

      <section role="tabpanel" className="rounded-3xl bg-white p-5 shadow-sm sm:p-6" data-testid={`panel-${tab}`}>
        {tab === "profile" && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-gray-600">About</h2>
            {data.hidden.bio ? <NotShared what="The biography" /> : p.bio ? <p className="whitespace-pre-line text-gray-800">{p.bio}</p> : <Empty text="No biography yet." />}
            {p.nameHidden && <p className="text-xs text-gray-600">Only the username is shown: the full name is not shared.</p>}
          </div>
        )}
        {tab === "academic" && (
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-gray-600">School</dt>
              <dd className="mt-1">{data.hidden.school ? <NotShared what="The school" /> : data.academic.school ? (
                <span className="text-gray-900">{data.academic.school.name}{data.academic.school.district ? <span className="block text-sm text-gray-600">{data.academic.school.district}</span> : null}</span>
              ) : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-gray-600">Olympiad level</dt>
              <dd className="mt-1 text-gray-900">{data.academic.level?.name ?? "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-bold uppercase tracking-wide text-gray-600">Olympiad programmes</dt>
              <dd className="mt-2 flex flex-wrap gap-2">
                {data.academic.programmes.length ? data.academic.programmes.map((x) => (
                  <span key={x.code} className="rounded-full bg-[#00428C]/10 px-3 py-1 text-sm font-semibold text-[#00428C]">{x.name}</span>
                )) : "—"}
              </dd>
            </div>
          </dl>
        )}
        {tab === "achievements" && (
          data.hidden.achievements || data.achievements === null ? <NotShared what="Achievements" />
            : data.achievements.length ? <ul className="grid gap-3 sm:grid-cols-2">{data.achievements.map((a) => <ItemCard key={a.id} item={a} />)}</ul>
            : <Empty text="No official achievements published yet." />
        )}
        {tab === "history" && (
          data.hidden.history || data.history === null ? <NotShared what="Olympiad history" />
            : data.history.length ? <ul className="space-y-3">{data.history.map((h) => <ItemCard key={h.id} item={h} />)}</ul>
            : <Empty text="No published Olympiad participation yet." />
        )}
      </section>
    </div>
  );
}
