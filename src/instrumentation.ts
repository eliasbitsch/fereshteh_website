export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.PDF_AUTOCONVERT !== "off"
  ) {
    const { catchUp } = await import("~/server/conversion");
    catchUp().catch((error) => console.error("Start-up check failed:", error));
  }
}
