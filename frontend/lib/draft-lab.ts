const key = "mun-lab-resolution";

export function shareResolutionWithLab(title: string, draft: string) {
  sessionStorage.setItem(key, JSON.stringify({ title, draft }));
}

export function readLabResolution(): { title: string; draft: string } | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    return typeof value?.title === "string" && typeof value?.draft === "string"
      ? value
      : null;
  } catch {
    return null;
  }
}
