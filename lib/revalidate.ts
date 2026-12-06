import { revalidatePath } from "next/cache";
export const refresh = () => revalidatePath("/", "layout");
