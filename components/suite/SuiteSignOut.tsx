"use client";

export default function SuiteSignOut() {
  async function out() {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/portal";
  }
  return <button type="button" className="st-out" onClick={out}>Sign out</button>;
}
