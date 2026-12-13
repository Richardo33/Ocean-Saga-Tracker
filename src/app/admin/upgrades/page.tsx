import { Suspense } from "react";
import { redirect } from "next/navigation";
import { hasAdminSession } from "@/features/auth/session";
import { getUpgradePageData } from "@/features/upgrade/repository";
import { UpgradeManager } from "@/features/upgrade/upgrade-manager";

async function UpgradePageContent() {
  if (!(await hasAdminSession())) redirect("/");
  const data = await getUpgradePageData();
  return <UpgradeManager {...data}/>;
}

export default function UpgradePage() {
  return <Suspense fallback={<main className="min-h-screen bg-[#f3fbfd] p-6"><div className="mx-auto h-80 max-w-6xl animate-pulse rounded-2xl bg-slate-100"/></main>}><UpgradePageContent/></Suspense>;
}
