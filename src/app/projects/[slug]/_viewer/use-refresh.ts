import { useRouter } from "next/navigation";
import { useEffect } from "react";

const CHECK_SECONDS = 5;

/** Asks the server for the newest state of this page again and again. */
export function useRefresh(isActive: boolean): void {
  const router = useRouter();
  useEffect(() => {
    if (!isActive) {
      return;
    }
    const timer = setInterval(() => {
      if (!document.hidden) {
        router.refresh();
      }
    }, CHECK_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [isActive, router]);
}
