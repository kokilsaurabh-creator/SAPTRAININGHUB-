"use client";
import { useEffect } from "react";

export default function PrintButton() {
  useEffect(() => {
    const imgs = Array.from(document.images);
    Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))).then(() => setTimeout(() => window.print(), 300));
  }, []);
  return <button className="btn-primary btn-sm" onClick={() => window.print()}>Print / Save as PDF</button>;
}
