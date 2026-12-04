/** Only application-relative destinations survive normalization. */
export function safeDestination(input: string | null) {
  if (
    !input ||
    !input.startsWith("/") ||
    input.startsWith("//") ||
    /[\\\u0000-\u0020\u007f]/.test(input)
  )
    return "/dashboard";
  try {
    const decoded = decodeURIComponent(input);
    if (/[\\\u0000-\u001f\u007f]/.test(decoded) || decoded.startsWith("//"))
      return "/dashboard";
    const url = new URL(input, "https://mun.invalid");
    if (
      url.origin !== "https://mun.invalid" ||
      url.pathname.startsWith("//") ||
      decodeURIComponent(url.pathname).startsWith("//") ||
      /^\/(?:login|register)(?:[/?#]|$)/i.test(decodeURIComponent(url.pathname))
    )
      return "/dashboard";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/dashboard";
  }
}
