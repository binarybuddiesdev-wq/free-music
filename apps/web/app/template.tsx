/** Re-mounted on every navigation: pages ease in instead of snapping (disabled for reduced motion in globals.css). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>
}
