import { getAdminState } from "~/server/admin-state";
import { adminRoute } from "~/server/http";

export const GET = adminRoute(() => getAdminState());
