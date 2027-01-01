"use client";
export default function Err({ reset }: { reset: () => void }) { return <div className="empty tall"><b>Something went wrong</b><p>Your Bag is safe. Please try again.</p><button className="btn" onClick={reset}>Try again</button></div>; }
