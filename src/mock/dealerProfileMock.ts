export function getDealerProfileMockImageUrl(dealerId: string, dealerName: string) {
  if (!import.meta.env.DEV || !dealerId) return null;

  const initials = dealerName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();

  return `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(
    dealerId,
  )}&backgroundColor=f97316,f59e0b&textColor=ffffff&fontSize=36&radius=50&chars=${encodeURIComponent(
    initials || "NA",
  )}`;
}
