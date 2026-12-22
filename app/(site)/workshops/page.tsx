import { redirect } from "next/navigation";

// The events page is now the Reset Circle page. Old links still land in the right place.
export default function Workshops() { redirect("/reset-circle"); }
