"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signInAction, signOutAction, type AuthActionState } from "@/features/auth/actions";

const initialState: AuthActionState = { status: "idle", message: "" };

export function AdminAccessButton({ isAdmin }: { isAdmin: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [state, formAction, pending] = useActionState(signInAction, initialState);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    passwordRef.current?.focus();
  }, [isOpen]);

  if (isAdmin) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/admin/roll" className="rounded-full border border-sky-200 bg-white px-4 py-2 text-sm font-semibold text-sky-900 shadow-sm transition hover:bg-sky-50">Roll Counter</Link>
        <Link href="/admin/upgrades" className="rounded-full border border-sky-200 bg-white px-4 py-2 text-sm font-semibold text-sky-900 shadow-sm transition hover:bg-sky-50">Hero Upgrade</Link>
        <form action={signOutAction}>
          <button className="rounded-full border border-sky-200 bg-white px-4 py-2 text-sm font-medium text-sky-900 shadow-sm transition hover:bg-sky-50" type="submit">
            Admin aktif · Keluar
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)} className="rounded-full bg-sky-950 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700">
        Update Data
      </button>
      {isOpen && (
        <dialog
          ref={dialogRef}
          aria-labelledby="admin-dialog-title"
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-slate-950 shadow-2xl backdrop:bg-slate-950/50"
          onClose={() => setIsOpen(false)}
          onClick={(event) => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">Admin access</p>
              <h2 id="admin-dialog-title" className="mt-1 text-xl font-semibold">Update Data</h2>
            </div>
            <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Tutup dialog" className="rounded-full px-2 py-1 text-xl leading-none text-slate-500 hover:bg-slate-100">×</button>
          </div>
          <form action={formAction} className="space-y-4">
            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium text-slate-700">Password admin</label>
              <input ref={passwordRef} autoComplete="current-password" id="admin-password" name="password" type="password" required maxLength={256} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-sky-700 focus:ring-2 focus:ring-sky-700/20" />
            </div>
            {state.status === "error" && <p role="alert" className="text-sm text-red-700">{state.message}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => dialogRef.current?.close()} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Batal</button>
              <button type="submit" disabled={pending} className="rounded-lg bg-sky-950 px-4 py-2 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60">{pending ? "Memeriksa…" : "Masuk"}</button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
