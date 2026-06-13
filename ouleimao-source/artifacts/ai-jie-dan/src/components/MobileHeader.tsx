import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ChevronLeft } from "lucide-react";

interface Props {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Fallback path used when browser history is empty. `back` is no longer a forced redirect. */
  back?: string;
  /** Hide the back button entirely. */
  hideBack?: boolean;
  right?: ReactNode;
  desktopHidden?: boolean;
}

export function MobileHeader({ title, subtitle, back, hideBack, right, desktopHidden = true }: Props) {
  const [, navigate] = useLocation();
  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      window.history.back();
    } else if (back) {
      navigate(back);
    } else {
      navigate("/");
    }
  };

  return (
    <div
      className={`sticky top-0 z-30 bg-white/95 backdrop-blur border-b ${desktopHidden ? "md:hidden" : ""}`}
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="flex items-center gap-2 h-12 px-2">
        {hideBack ? (
          <span className="w-6" />
        ) : (
          <button
            onClick={handleBack}
            aria-label="返回"
            className="p-2 -ml-1 rounded-full hover:bg-muted/60 active:bg-muted text-foreground"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <div className="flex-1 min-w-0 text-center">
          <div className="font-semibold text-sm truncate leading-tight">{title}</div>
          {subtitle && <div className="text-[11px] text-muted-foreground truncate leading-tight">{subtitle}</div>}
        </div>
        <div className="flex items-center gap-1 min-w-[40px] justify-end">{right}</div>
      </div>
    </div>
  );
}

export default MobileHeader;
