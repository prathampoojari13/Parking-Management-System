/**
 * Bottom parking-gate illustration for the expanded sidebar,
 * blended seamlessly into the dark navy-blue sidebar background.
 */
export function SidebarParkingIllustration() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative mt-auto w-full shrink-0 select-none overflow-hidden"
    >
      <img
        src="/images/sidebar-parking-illustration.jpg"
        alt=""
        className="block h-auto w-full object-contain object-bottom"
      />
      <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#0E2B5D] via-[#0E2B5D]/60 to-transparent" />
    </div>
  );
}
