import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Waves } from "lucide-react";
import { hasAdminSession } from "@/features/auth/session";
import { getRollPageData } from "@/features/roll/repository";
import { RollCounter } from "@/features/roll/roll-counter";

async function RollPageContent() {
  if (!(await hasAdminSession())) redirect("/");
  const data = await getRollPageData();
  return <RollCounter {...data} />;
}

export default function RollPage() {
  return <main className="min-h-screen bg-[#f3fbfd] text-slate-950"><header className="sticky top-0 z-20 flex items-center justify-between border-b border-sky-950/10 bg-[#f3fbfd]/95 px-4 py-3 backdrop-blur sm:px-8"><Link href="/" className="flex items-center gap-2 text-sm font-semibold text-sky-950"><Waves size={19}/>Ocean Saga</Link><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">Admin · Roll Counter</span></header><Suspense fallback={<div className="mx-auto mt-10 h-72 max-w-5xl animate-pulse rounded-2xl bg-slate-100"/>}><RollPageContent/></Suspense></main>;
}
