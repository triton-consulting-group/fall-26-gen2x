"use client";

function greetingForHour(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Uses the viewer's local time, so it renders on the client. */
export function TimeGreeting() {
  const greeting = greetingForHour(new Date().getHours());
  return (
    <h1 suppressHydrationWarning className="text-3xl font-semibold tracking-tight text-[#1c2430]">
      {greeting}
    </h1>
  );
}
