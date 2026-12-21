import { permanentRedirect } from "@/i18n/navigation";

/**
 * The payment page moved to /empezar; old /pagar links land there.
 * and bookmarks land there: /pagar -> /empezar.
 */
export default async function MembresiasPage({
  params,
}: PageProps<"/[locale]/membresias">): Promise<null> {
  const { locale } = await params;
  permanentRedirect({ href: "/empezar", locale });
  return null;
}
