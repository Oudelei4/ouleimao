import { Link } from "wouter";

type Props = {
  src?: string | null;
  size?: number;
  className?: string;
  href?: string;
  ring?: boolean;
};

export function UserAvatar({ src, size = 40, className = "", href, ring = false }: Props) {
  const inner = src ? (
    <img src={src} alt="" className="w-full h-full object-cover" />
  ) : (
    <img src="/brand/ouleimao-logo-192.png" alt="" className="w-full h-full object-cover" />
  );
  const wrap = (
    <div
      className={`rounded-full overflow-hidden bg-black shrink-0 ${ring ? "ring-2 ring-white shadow" : ""} ${className}`}
      style={{ width: size, height: size }}
    >
      {inner}
    </div>
  );
  return href ? <Link href={href} className="shrink-0">{wrap}</Link> : wrap;
}
