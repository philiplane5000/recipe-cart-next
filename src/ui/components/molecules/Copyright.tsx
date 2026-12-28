export function Copyright() {
  const year = new Date().getFullYear();
  return (
    <small className="text-text-muted text-xs font-semibold tracking-widest uppercase">
      © {year} Recipe Cart. All rights reserved.
    </small>
  );
}
