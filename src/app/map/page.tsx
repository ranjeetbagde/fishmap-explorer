import { redirect } from "next/navigation";

/**
 * /map is an alias for the map-first homepage (/).
 * The interactive map is the main product and lives at /.
 */
export default function MapPage() {
  redirect("/");
}
