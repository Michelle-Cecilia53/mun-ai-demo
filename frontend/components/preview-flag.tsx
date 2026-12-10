export function PreviewFlag({ country }: { country: string }) {
  const hasFlag = ["FRA", "KEN", "BRA", "IND", "CHN", "USA"].includes(country);
  return (
    <span className="preview-flag" data-country={country} aria-hidden="true">
      {hasFlag ? <i /> : country}
    </span>
  );
}
