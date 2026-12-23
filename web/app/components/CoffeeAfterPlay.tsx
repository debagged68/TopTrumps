"use client";
import Link from "next/link";
import { Coffee } from "lucide-react";
import { usePersonAccess } from "../../lib/person-access";

// Only after a completed game; never interrupts the round or appears for an owner/buyer.
export default function CoffeeAfterPlay() {
  const access = usePersonAccess();
  if (access.loading || access.person || !access.payments) return null;
  return <div className="coffee-result-prompt coffee-round-prompt">
    <Link className="coffee-result-link" href="/packs#person-access">
      <Coffee size={17} aria-hidden="true" /> Enjoying the game? Unlock every character · £3.50
    </Link>
  </div>;
}
