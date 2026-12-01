export function UserAvatar({
  name,
  src,
  className = "size-10",
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  if (src) {
    return <img src={src} alt="" className={`${className} shrink-0 rounded-full object-cover`} />;
  }
  return (
    <div
      className={`flex ${className} shrink-0 items-center justify-center rounded-full bg-primary font-bold uppercase text-primary-foreground`}
    >
      {name.charAt(0)}
    </div>
  );
}